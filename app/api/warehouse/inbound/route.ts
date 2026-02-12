import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createInboundOrder, receiveGoods, completePutaway } from '@/lib/warehouse/service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, branchId, ...data } = body;

    const supabase = await createClient();
    
    // Verify user is authenticated
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    switch (action) {
      case 'create':
        const newOrder = await createInboundOrder(branchId, data);
        return NextResponse.json(newOrder);

      case 'receive':
        const { inboundOrderId, quantityReceived, moveToPutaway } = data;
        const receivedOrder = await receiveGoods(inboundOrderId, quantityReceived, moveToPutaway);
        return NextResponse.json(receivedOrder);

      case 'completePutaway':
        const { inboundOrderId: putawayId } = data;
        const result = await completePutaway(putawayId);
        return NextResponse.json(result);

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('[v0] Inbound API error:', error);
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

    if (!branchId) {
      return NextResponse.json({ error: 'branchId required' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('inbound_orders')
      .select('*')
      .eq('branch_id', branchId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error) {
    console.error('[v0] Inbound fetch error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
