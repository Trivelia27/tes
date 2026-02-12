import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getInventoryBalance, getInventoryWithVariance } from '@/lib/warehouse/service';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId');
    const includeVariance = searchParams.get('variance') === 'true';

    if (!branchId) {
      return NextResponse.json({ error: 'branchId required' }, { status: 400 });
    }

    if (includeVariance) {
      const data = await getInventoryWithVariance(branchId);
      return NextResponse.json(data);
    } else {
      const data = await getInventoryBalance(branchId);
      return NextResponse.json(data);
    }
  } catch (error) {
    console.error('[v0] Inventory fetch error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, branchId, ...data } = body;

    const supabase = await createClient();
    
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    switch (action) {
      case 'bulkImport':
        // Import inventory items from Excel
        const { items } = data;
        const { data: imported, error } = await supabase
          .from('inventory_master')
          .upsert(
            items.map((item: any) => ({
              branch_id: branchId,
              ...item,
              updated_at: new Date().toISOString(),
            })),
            { onConflict: 'id' }
          )
          .select();

        if (error) throw error;
        return NextResponse.json({ imported: imported?.length || 0 });

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('[v0] Inventory action error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
