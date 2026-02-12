import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/warehouse/outbound/ship
 * Complete shipment - update status to SHIPPED and finalize pick details
 */
export async function POST(req: NextRequest) {
  try {
    const { outboundOrderId, shippedBy } = await req.json();

    if (!outboundOrderId) {
      return NextResponse.json(
        { error: 'Missing outbound order ID' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Get the outbound order
    const { data: order, error: orderError } = await supabase
      .from('outbound_orders')
      .select('*')
      .eq('id', outboundOrderId)
      .single();

    if (orderError || !order) {
      return NextResponse.json({ error: 'Outbound order not found' }, { status: 404 });
    }

    // Get all picked items for this order
    const { data: orderItems, error: itemsError } = await supabase
      .from('outbound_order_items')
      .select('*')
      .eq('outbound_order_id', outboundOrderId);

    if (itemsError) {
      return NextResponse.json({ error: 'Failed to fetch order items' }, { status: 500 });
    }

    // Check if all items are picked
    const allPicked = orderItems?.every(item => item.status === 'PICKED');
    if (!allPicked) {
      return NextResponse.json(
        { error: 'Not all items have been picked' },
        { status: 400 }
      );
    }

    // Update pick details status to SHIPPED
    const { error: pickDetailsError } = await supabase
      .from('outbound_pick_details')
      .update({
        status: 'SHIPPED',
        picked_date: new Date().toISOString().split('T')[0],
        picked_by: shippedBy || 'System',
        updated_at: new Date().toISOString(),
      })
      .eq(
        'outbound_order_item_id',
        orderItems
          ?.map(item => item.id)
          .join(',') || ''
      );

    // Update outbound order items
    await supabase
      .from('outbound_order_items')
      .update({
        quantity_shipped: 'quantity_picked',
        status: 'SHIPPED',
        updated_at: new Date().toISOString(),
      })
      .eq('outbound_order_id', outboundOrderId);

    // Update outbound order
    const { error: updateError } = await supabase
      .from('outbound_orders')
      .update({
        status: 'SHIPPED',
        shipped_date: new Date().toISOString().split('T')[0],
        shipped_by: shippedBy || 'System',
        updated_at: new Date().toISOString(),
      })
      .eq('id', outboundOrderId);

    if (updateError) {
      return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
    }

    // Create stock movement log for shipment
    await supabase.from('stock_movements').insert({
      branch_id: order.branch_id,
      movement_type: 'OUTBOUND',
      reference_id: outboundOrderId,
      reference_number: order.order_number,
      quantity_change: 0,
      recorded_by: shippedBy || 'System',
      reason: 'Order shipped',
    });

    return NextResponse.json({
      success: true,
      message: 'Order shipped successfully',
      data: { outboundOrderId, shippedDate: new Date().toISOString().split('T')[0] },
    });
  } catch (error) {
    console.error('Error shipping order:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
