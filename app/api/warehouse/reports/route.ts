import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sendWarehouseReport } from '@/lib/warehouse/email-service';
import { getInventoryWithVariance } from '@/lib/warehouse/service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, branchId, reportType, recipientEmail } = body;

    const supabase = await createClient();

    // Verify user is authenticated
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get branch info
    const { data: branch, error: branchError } = await supabase
      .from('branches')
      .select('*')
      .eq('id', branchId)
      .single();

    if (branchError || !branch) {
      return NextResponse.json({ error: 'Branch not found' }, { status: 404 });
    }

    switch (action) {
      case 'send-daily-inventory':
        // Fetch inventory data
        const inventory = await getInventoryWithVariance(branchId);
        const totalSystemQty = inventory.reduce((sum, item) => sum + item.system_quantity, 0);
        const totalActualQty = inventory.reduce((sum, item) => sum + item.actual_quantity, 0);
        const totalVariance = inventory.reduce((sum, item) => sum + item.variance, 0);

        const reportResult = await sendWarehouseReport({
          type: 'daily-inventory',
          branchId,
          branchName: branch.name,
          recipientEmail,
          data: {
            totalItems: inventory.length,
            totalSystemQty,
            totalActualQty,
            variance: totalVariance,
            items: inventory,
          },
          timestamp: new Date(),
        });

        return NextResponse.json(reportResult);

      case 'send-variance-alert':
        // Fetch inventory with variance
        const inventoryWithVariance = await getInventoryWithVariance(branchId);
        const itemsWithVariance = inventoryWithVariance.filter(
          (item) => Math.abs(item.variance) > 0
        );

        if (itemsWithVariance.length === 0) {
          return NextResponse.json({
            success: true,
            message: 'No variance items to report',
          });
        }

        const varianceReport = await sendWarehouseReport({
          type: 'variance-alert',
          branchId,
          branchName: branch.name,
          recipientEmail,
          data: {
            items: itemsWithVariance,
            totalVariance: itemsWithVariance.reduce((sum, item) => sum + item.variance, 0),
          },
          timestamp: new Date(),
        });

        return NextResponse.json(varianceReport);

      case 'send-picking-summary':
        // Fetch picking data from today
        const { data: pickedOrders } = await supabase
          .from('outbound_orders')
          .select('*')
          .eq('branch_id', branchId)
          .in('status', ['Picking', 'Picked'])
          .order('picking_date', { ascending: false });

        const pickingSummary = await sendWarehouseReport({
          type: 'picking-summary',
          branchId,
          branchName: branch.name,
          recipientEmail,
          data: {
            orders: pickedOrders || [],
            totalPicked: (pickedOrders || []).filter((o) => o.status === 'Picked').length,
            totalShipped: (pickedOrders || []).length,
          },
          timestamp: new Date(),
        });

        return NextResponse.json(pickingSummary);

      case 'send-shipping-manifest':
        // Fetch shipped orders from today
        const { data: shippedOrders } = await supabase
          .from('outbound_orders')
          .select('*')
          .eq('branch_id', branchId)
          .eq('status', 'Shipped')
          .order('updated_at', { ascending: false });

        const shippingManifest = await sendWarehouseReport({
          type: 'shipping-manifest',
          branchId,
          branchName: branch.name,
          recipientEmail,
          data: {
            orders: shippedOrders || [],
          },
          timestamp: new Date(),
        });

        return NextResponse.json(shippingManifest);

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('[v0] Reporting API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
