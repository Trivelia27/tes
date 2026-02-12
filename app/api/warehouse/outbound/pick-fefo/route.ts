import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/warehouse/outbound/pick-fefo
 * Implement FEFO (First Expired, First Out) picking logic
 * Automatically picks items from pallets with earliest expiry dates first
 */
export async function POST(req: NextRequest) {
  try {
    const { outboundOrderItemId, quantityToPick, branchId } = await req.json();

    if (!outboundOrderItemId || !quantityToPick || !branchId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Get the outbound order item details
    const { data: orderItem, error: itemError } = await supabase
      .from('outbound_order_items')
      .select(`
        *,
        outbound_orders(id, order_number, branch_id),
        products(id, item_code, qty_per_pallet)
      `)
      .eq('id', outboundOrderItemId)
      .single();

    if (itemError || !orderItem) {
      return NextResponse.json({ error: 'Outbound order item not found' }, { status: 404 });
    }

    const productId = orderItem.product_id;
    const outboundOrderId = orderItem.outbound_orders.id;

    // Get available pallets sorted by expiry date (FEFO - earliest first)
    const { data: pallets, error: palletError } = await supabase
      .from('pallets')
      .select('*')
      .eq('branch_id', branchId)
      .eq('product_id', productId)
      .eq('status', 'AVAILABLE')
      .order('expiry_date', { ascending: true }) // Earliest expiry first
      .order('created_at', { ascending: true }); // Then oldest pallets first

    if (palletError) {
      return NextResponse.json({ error: 'Failed to fetch pallets' }, { status: 500 });
    }

    if (!pallets || pallets.length === 0) {
      return NextResponse.json(
        { error: 'No available stock for this item' },
        { status: 400 }
      );
    }

    // Calculate total available quantity
    const totalAvailable = pallets.reduce((sum, p) => sum + p.quantity_drums, 0);
    if (totalAvailable < quantityToPick) {
      return NextResponse.json(
        {
          error: `Insufficient stock. Available: ${totalAvailable}, Requested: ${quantityToPick}`,
        },
        { status: 400 }
      );
    }

    // FEFO picking logic - pick from pallets in order of expiry
    let remainingToPick = quantityToPick;
    let fefoRank = 1;
    const pickDetails = [];
    const palletUpdates = [];

    for (const pallet of pallets) {
      if (remainingToPick <= 0) break;

      const quantityFromThisPallet = Math.min(pallet.quantity_drums, remainingToPick);

      pickDetails.push({
        outbound_order_item_id: outboundOrderItemId,
        pallet_id: pallet.id,
        quantity_picked: quantityFromThisPallet,
        expiry_date: pallet.expiry_date,
        batch_number: pallet.batch_number,
        fefo_rank: fefoRank,
        status: 'PENDING',
      });

      palletUpdates.push({
        palletId: pallet.id,
        newQuantity: pallet.quantity_drums - quantityFromThisPallet,
        newStatus: pallet.quantity_drums - quantityFromThisPallet === 0 ? 'PICKED' : 'AVAILABLE',
      });

      remainingToPick -= quantityFromThisPallet;
      fefoRank++;
    }

    // Insert pick details
    const { error: pickError } = await supabase
      .from('outbound_pick_details')
      .insert(pickDetails);

    if (pickError) {
      return NextResponse.json({ error: 'Failed to record pick details' }, { status: 500 });
    }

    // Update pallets
    for (const update of palletUpdates) {
      await supabase
        .from('pallets')
        .update({
          quantity_drums: update.newQuantity,
          status: update.newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', update.palletId);
    }

    // Update outbound order item
    const { error: updateItemError } = await supabase
      .from('outbound_order_items')
      .update({
        quantity_picked: (orderItem.quantity_picked || 0) + quantityToPick,
        status: 'PICKED',
        updated_at: new Date().toISOString(),
      })
      .eq('id', outboundOrderItemId);

    if (updateItemError) {
      return NextResponse.json({ error: 'Failed to update order item' }, { status: 500 });
    }

    // Update outbound order status to PICKING
    const { error: orderUpdateError } = await supabase
      .from('outbound_orders')
      .update({
        status: 'PICKING',
        fefo_applied: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', outboundOrderId);

    if (orderUpdateError) {
      return NextResponse.json({ error: 'Failed to update outbound order' }, { status: 500 });
    }

    // Update inventory quantities (deduct picked quantity from available)
    const { data: inventory, error: invError } = await supabase
      .from('inventory')
      .select('*')
      .eq('branch_id', branchId)
      .eq('product_id', productId)
      .order('expiry_date', { ascending: true })
      .limit(1)
      .single();

    if (inventory) {
      await supabase
        .from('inventory')
        .update({
          quantity_available: Math.max(0, (inventory.quantity_available || 0) - quantityToPick),
          quantity_picked: (inventory.quantity_picked || 0) + quantityToPick,
          updated_at: new Date().toISOString(),
        })
        .eq('id', inventory.id);
    }

    // Create stock movement log
    await supabase.from('stock_movements').insert({
      branch_id: branchId,
      product_id: productId,
      movement_type: 'OUTBOUND',
      reference_id: outboundOrderId,
      reference_number: orderItem.outbound_orders.order_number,
      quantity_change: -quantityToPick,
      reason: `FEFO Picking - ${fefoRank - 1} pallets picked (earliest expiry first)`,
    });

    return NextResponse.json({
      success: true,
      message: 'FEFO picking completed successfully',
      data: {
        quantityPicked: quantityToPick,
        palletsUsed: pickDetails.length,
        fefoDetails: pickDetails,
      },
    });
  } catch (error) {
    console.error('Error during FEFO picking:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
