import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/warehouse/inventory/history?branchId=xxx&productId=yyy&days=30
 * Get stock movement history for audit trail
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get('branchId');
    const productId = searchParams.get('productId');
    const days = parseInt(searchParams.get('days') || '30');

    if (!branchId) {
      return NextResponse.json(
        { error: 'Branch ID is required' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Calculate date range
    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - days);
    const from = fromDate.toISOString().split('T')[0];

    let query = supabase
      .from('stock_movements')
      .select('*')
      .eq('branch_id', branchId)
      .gte('created_at', from);

    if (productId) {
      query = query.eq('product_id', productId);
    }

    const { data: movements, error: movementError } = await query.order(
      'created_at',
      { ascending: false }
    );

    if (movementError) {
      return NextResponse.json(
        { error: 'Failed to fetch stock movements' },
        { status: 500 }
      );
    }

    // Group by day
    const groupedByDay: Record<string, any[]> = {};
    (movements || []).forEach(movement => {
      const date = new Date(movement.created_at).toISOString().split('T')[0];
      if (!groupedByDay[date]) {
        groupedByDay[date] = [];
      }
      groupedByDay[date].push(movement);
    });

    return NextResponse.json({
      success: true,
      data: {
        total_movements: movements?.length || 0,
        date_range: {
          from,
          to: new Date().toISOString().split('T')[0],
          days,
        },
        by_day: groupedByDay,
        summary: {
          inbound: (movements || []).filter(m => m.movement_type === 'INBOUND').length,
          outbound: (movements || []).filter(m => m.movement_type === 'OUTBOUND').length,
          adjustment: (movements || []).filter(m => m.movement_type === 'ADJUSTMENT').length,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching inventory history:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
