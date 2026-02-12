import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/warehouse/inbound/putaway
 * Complete putaway - move items from receiving to storage location and create pallets
 */
export async function POST(req: NextRequest) {
  try {
    const { inboundOrderItemId, locationId, quantityToPutaway, palletNumbers } = await req.json();

    if (!inboundOrderItemId || !locationId || !quantityToPutaway) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Get the inbound order item details
    const { data: orderItem, error: itemError } = await supabase
      .from('inbound_order_items')
      .select(`
        *,
        inbound_orders(id, branch_id, order_number),
        products(id, item_code, qty_per_pallet)
      `)
      .eq('id', inboundOrderItemId)
      .single();

    if (itemError || !orderItem) {
      return NextResponse.json({ error: 'Inbound order item not found' }, { status: 404 });
    }

    const branchId = orderItem.inbound_orders.branch_id;
    const productId = orderItem.product_id;
    const qtyPerPallet = orderItem.products.qty_per_pallet || 4;
    const numberOfPallets = Math.ceil(quantityToPutaway / qtyPerPallet);

    // Create pallets for this putaway
    const palletInserts = [];
    for (let i = 0; i < numberOfPallets; i++) {
      const palletNumber = palletNumbers?.[i] || `PALLET-${Date.now()}-${i}`;
      const quantityForThisPallet = Math.min(qtyPerPallet, quantityToPutaway - i * qtyPerPallet);

      palletInserts.push({
        branch_id: branchId,
        product_id: productId,
        pallet_number: palletNumber,
        quantity_drums: quantityForThisPallet,
        expiry_date: orderItem.expiry_date,
        batch_number: orderItem.batch_number,
        status: 'AVAILABLE',
        location_id: locationId,
      });
    }

    const { error: palletError } = await supabase
      .from('pallets')
      .insert(palletInserts);

    if (palletError) {
      return NextResponse.json({ error: 'Failed to create pallets' }, { status: 500 });
    }

    // Update inventory
    const { data: existingInventory } = await supabase
      .from('inventory')
      .select('quantity_available')
      .eq('branch_id', branchId)
      .eq('product_id', productId)
      .eq('location_id', locationId)
      .eq('expiry_date', orderItem.expiry_date)
      .single();

    if (existingInventory) {
      // Update existing inventory
      await supabase
        .from('inventory')
        .update({
          quantity_available: existingInventory.quantity_available + quantityToPutaway,
          updated_at: new Date().toISOString(),
        })
        .eq('branch_id', branchId)
        .eq('product_id', productId)
        .eq('location_id', locationId)
        .eq('expiry_date', orderItem.expiry_date);
    } else {
      // Create new inventory record
      await supabase.from('inventory').insert({
        branch_id: branchId,
        product_id: productId,
        location_id: locationId,
        quantity_available: quantityToPutaway,
        expiry_date: orderItem.expiry_date,
        batch_number: orderItem.batch_number,
      });
    }

    // Update inbound order item status
    await supabase
      .from('inbound_order_items')
      .update({
        quantity_stocked: quantityToPutaway,
        status: 'STOCKED',
        location_id: locationId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', inboundOrderItemId);

    // Check if all items in the inbound order are stocked
    const { data: allItems } = await supabase
      .from('inbound_order_items')
      .select('status')
      .eq('inbound_order_id', orderItem.inbound_orders.id);

    const allStocked = allItems?.every(item => item.status === 'STOCKED');

    if (allStocked) {
      // Update inbound order to COMPLETED
      await supabase
        .from('inbound_orders')
        .update({
          status: 'COMPLETED',
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderItem.inbound_orders.id);
    }

    // Create stock movement log
    await supabase.from('stock_movements').insert({
      branch_id: branchId,
      product_id: productId,
      movement_type: 'INBOUND',
      reference_id: orderItem.inbound_orders.id,
      reference_number: orderItem.inbound_orders.order_number,
      quantity_change: quantityToPutaway,
      to_location_id: locationId,
      expiry_date: orderItem.expiry_date,
      batch_number: orderItem.batch_number,
      reason: `Putaway to location - ${numberOfPallets} pallets created`,
    });

    return NextResponse.json({
      success: true,
      message: 'Putaway completed successfully',
      data: {
        palletCreated: numberOfPallets,
        quantityStocked: quantityToPutaway,
        locationId,
      },
    });
  } catch (error) {
    console.error('Error during putaway:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
