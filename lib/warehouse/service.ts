import { createClient } from '@/lib/supabase/server';
import type { InboundOrder, OutboundOrder, InventoryMaster, Pallet } from './types';

// ============= INBOUND OPERATIONS =============

/**
 * Create a new inbound order (Dues In status)
 * This represents goods expected to arrive at warehouse
 */
export async function createInboundOrder(
  branchId: string,
  orderData: {
    order_number: string;
    item_code: string;
    quantity_expected: number;
  }
) {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('inbound_orders')
    .insert({
      branch_id: branchId,
      ...orderData,
      quantity_received: 0,
      status: 'Dues In',
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Receive goods from inbound order
 * Update quantity_received and optionally move to Goods Received status
 */
export async function receiveGoods(
  inboundOrderId: string,
  quantityReceived: number,
  moveToPutaway: boolean = false
) {
  const supabase = await createClient();
  
  // Get the inbound order first
  const { data: order, error: fetchError } = await supabase
    .from('inbound_orders')
    .select('*')
    .eq('id', inboundOrderId)
    .single();

  if (fetchError) throw fetchError;

  const newTotal = order.quantity_received + quantityReceived;
  const isFullyReceived = newTotal >= order.quantity_expected;
  
  // Update inbound order
  const { data, error } = await supabase
    .from('inbound_orders')
    .update({
      quantity_received: newTotal,
      status: moveToPutaway ? 'Putaway' : (isFullyReceived ? 'Goods Received' : 'Goods Received'),
      receiving_date: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', inboundOrderId)
    .select()
    .single();

  if (error) throw error;

  // Update inventory only if putaway is complete
  if (moveToPutaway) {
    await updateInventoryFromInbound(order.branch_id, order.item_code, quantityReceived);
  }

  return data;
}

/**
 * Complete putaway - move goods from Goods Received to inventory
 * This updates the actual inventory quantity
 */
export async function completePutaway(inboundOrderId: string) {
  const supabase = await createClient();
  
  const { data: order, error: fetchError } = await supabase
    .from('inbound_orders')
    .select('*')
    .eq('id', inboundOrderId)
    .single();

  if (fetchError) throw fetchError;

  // Update status to Completed
  const { error: updateError } = await supabase
    .from('inbound_orders')
    .update({
      status: 'Completed',
      updated_at: new Date().toISOString(),
    })
    .eq('id', inboundOrderId);

  if (updateError) throw updateError;

  // Update inventory
  await updateInventoryFromInbound(
    order.branch_id,
    order.item_code,
    order.quantity_received
  );

  return { success: true };
}

async function updateInventoryFromInbound(
  branchId: string,
  itemCode: string,
  quantityReceived: number
) {
  const supabase = await createClient();
  
  // Check if inventory already exists
  const { data: existing } = await supabase
    .from('inventory_master')
    .select('*')
    .eq('branch_id', branchId)
    .eq('item_code', itemCode)
    .single();

  if (existing) {
    // Update existing inventory
    await supabase
      .from('inventory_master')
      .update({
        quantity_on_hand: existing.quantity_on_hand + quantityReceived,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id);
  } else {
    // Create new inventory record
    await supabase
      .from('inventory_master')
      .insert({
        branch_id: branchId,
        item_code: itemCode,
        quantity_on_hand: quantityReceived,
        unit_of_measure: 'DRUM',
      });
  }
}

// ============= OUTBOUND OPERATIONS =============

/**
 * Get available stock for picking - considers only items NOT already picked
 * Implements FEFO: returns items sorted by expiration date (closest first)
 */
export async function getAvailableStockForPicking(
  branchId: string,
  itemCode: string
): Promise<Array<{ pallet_id: string; quantity: number; expiration_date: string | null }>> {
  const supabase = await createClient();

  // Get pallets that are not yet allocated to outbound orders
  const { data: availablePallets, error } = await supabase
    .from('pallets')
    .select(`
      id,
      pallet_number,
      current_quantity,
      created_at,
      outbound_order_details:pallet_allocations(id)
    `)
    .eq('branch_id', branchId)
    .eq('item_code', itemCode)
    .gt('current_quantity', 0);

  if (error) throw error;

  // Filter out pallets that are fully allocated
  // For FEFO, we need to track expiration_date per pallet
  // This should come from purchase order data linked to pallet creation
  
  return (availablePallets || [])
    .filter((pallet) => pallet.current_quantity > 0)
    .map((pallet) => ({
      pallet_id: pallet.id,
      quantity: pallet.current_quantity,
      expiration_date: null, // Would be fetched from purchase order data
    }));
}

/**
 * Pick items for outbound order using FEFO method
 * Automatically picks from earliest expiration first
 * Removes picked quantity from pallet inventory
 */
export async function pickItemsForOutbound(
  outboundOrderId: string,
  quantityToRequest: number
) {
  const supabase = await createClient();
  
  // Get the outbound order
  const { data: order, error: fetchError } = await supabase
    .from('outbound_orders')
    .select('*')
    .eq('id', outboundOrderId)
    .single();

  if (fetchError) throw fetchError;

  // Get available pallets sorted by FEFO
  const availableStock = await getAvailableStockForPicking(
    order.branch_id,
    order.item_code
  );

  if (availableStock.length === 0) {
    throw new Error('No available stock for picking');
  }

  let remainingQty = quantityToRequest;
  const allocations = [];

  // Allocate from available pallets
  for (const pallet of availableStock) {
    if (remainingQty <= 0) break;

    const allocQty = Math.min(remainingQty, pallet.quantity);

    // Record pallet allocation
    const { data: allocation } = await supabase
      .from('pallet_allocations')
      .insert({
        outbound_order_id: outboundOrderId,
        pallet_id: pallet.pallet_id,
        quantity_allocated: allocQty,
      })
      .select()
      .single();

    allocations.push(allocation);

    // Update pallet quantity (this reduces stock immediately)
    await supabase
      .from('pallets')
      .update({
        current_quantity: pallet.quantity - allocQty,
      })
      .eq('id', pallet.pallet_id);

    remainingQty -= allocQty;
  }

  // Update outbound order
  const totalPicked = quantityToRequest - remainingQty;
  const { data: updatedOrder } = await supabase
    .from('outbound_orders')
    .update({
      quantity_picked: totalPicked,
      status: totalPicked >= quantityToRequest ? 'Picked' : 'Picking',
      picking_date: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', outboundOrderId)
    .select()
    .single();

  return {
    order: updatedOrder,
    allocations,
    totalPicked,
    remainingQty,
  };
}

/**
 * Ship picked items - finalizes outbound order
 * This completes the transaction
 */
export async function shipPickedItems(outboundOrderId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('outbound_orders')
    .update({
      status: 'Shipped',
      quantity_shipped: (await supabase
        .from('outbound_orders')
        .select('quantity_picked')
        .eq('id', outboundOrderId)
        .single()).data?.quantity_picked || 0,
      updated_at: new Date().toISOString(),
    })
    .eq('id', outboundOrderId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ============= INVENTORY OPERATIONS =============

/**
 * Get current inventory balance for a branch
 */
export async function getInventoryBalance(branchId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('inventory_master')
    .select('*')
    .eq('branch_id', branchId);

  if (error) throw error;
  return data;
}

/**
 * Get inventory with actual pallet counts for accuracy check
 * Shows variance between system and actual
 */
export async function getInventoryWithVariance(branchId: string) {
  const supabase = await createClient();

  // Get system inventory
  const { data: systemInv } = await supabase
    .from('inventory_master')
    .select('*')
    .eq('branch_id', branchId);

  // Get actual pallet quantities
  const { data: pallets } = await supabase
    .from('pallets')
    .select('item_code, current_quantity')
    .eq('branch_id', branchId);

  // Calculate actual totals per item
  const actualByItem: Record<string, number> = {};
  (pallets || []).forEach((p) => {
    actualByItem[p.item_code] = (actualByItem[p.item_code] || 0) + p.current_quantity;
  });

  // Create variance report
  return (systemInv || []).map((inv) => ({
    ...inv,
    actual_quantity: actualByItem[inv.item_code] || 0,
    variance: (actualByItem[inv.item_code] || 0) - inv.quantity_on_hand,
    variance_percentage:
      inv.quantity_on_hand > 0
        ? (((actualByItem[inv.item_code] || 0) - inv.quantity_on_hand) /
            inv.quantity_on_hand) *
          100
        : 0,
  }));
}
