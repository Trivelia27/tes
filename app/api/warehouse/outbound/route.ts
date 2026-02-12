import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { pickItemsForOutbound, shipPickedItems } from '@/lib/warehouse/service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, ...data } = body;

    const supabase = await createClient();
    
    // Verify user is authenticated
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    switch (action) {
      case 'create':
        const { branchId, orderData } = data;
        const { data: newOrder, error } = await supabase
          .from('outbound_orders')
          .insert({
            branch_id: branchId,
            ...orderData,
            quantity_picked: 0,
            quantity_shipped: 0,
            status: 'Open',
          })
          .select()
          .single();

        if (error) throw error;
        return NextResponse.json(newOrder);

      case 'pick':
        const { outboundOrderId, quantityToRequest } = data;
        const result = await pickItemsForOutbound(outboundOrderId, quantityToRequest);
        return NextResponse.json(result);

      case 'ship':
        const { outboundOrderId: shipId } = data;
        const shipped = await shipPickedItems(shipId);
        return NextResponse.json(shipped);

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('[v0] Outbound API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId');
    const status = searchParams.get('status');

    let query = supabase
      .from('outbound_orders')
      .select('*')
      .eq('branch_id', branchId);

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error) {
    console.error('[v0] Outbound fetch error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
