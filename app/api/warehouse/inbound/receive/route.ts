import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/warehouse/inbound/receive
 * Mark goods as received and update inventory
 */
export async function POST(req: NextRequest) {
  try {
    const { inboundOrderId, itemId, quantityReceived, expiryDate, batchNumber } = await req.json();

    if (!inboundOrderId || !itemId || !quantityReceived) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Get the inbound order
    const { data: inboundOrder, error: orderError } = await supabase
      .from('inbound_orders')
      .select('*')
      .eq('id', inboundOrderId)
      .single();

    if (orderError || !inboundOrder) {
      return NextResponse.json({ error: 'Inbound order not found' }, { status: 404 });
    }

    // Update inbound order item with received quantity
    const { error: updateError } = await supabase
      .from('inbound_order_items')
      .update({
        quantity_received: quantityReceived,
        status: 'RECEIVED',
        updated_at: new Date().toISOString(),
      })
      .eq('inbound_order_id', inboundOrderId)
      .eq('product_id', itemId);

    if (updateError) {
      return NextResponse.json({ error: 'Failed to update inbound item' }, { status: 500 });
    }

    // Update inbound order status to GOODS_RECEIVED
    const { error: orderUpdateError } = await supabase
      .from('inbound_orders')
      .update({
        status: 'GOODS_RECEIVED',
        received_date: new Date().toISOString().split('T')[0],
        updated_at: new Date().toISOString(),
      })
      .eq('id', inboundOrderId);

    if (orderUpdateError) {
      return NextResponse.json({ error: 'Failed to update inbound order' }, { status: 500 });
    }

    // Create stock movement log
    await supabase.from('stock_movements').insert({
      branch_id: inboundOrder.branch_id,
      product_id: itemId,
      movement_type: 'INBOUND',
      reference_id: inboundOrderId,
      reference_number: inboundOrder.order_number,
      quantity_change: quantityReceived,
      expiry_date: expiryDate,
      batch_number: batchNumber,
      reason: 'Goods received from inbound order',
    });

    return NextResponse.json({
      success: true,
      message: 'Goods received successfully',
      data: { inboundOrderId, quantityReceived },
    });
  } catch (error) {
    console.error('Error receiving goods:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
