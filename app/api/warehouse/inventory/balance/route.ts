import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/warehouse/inventory/balance?branchId=xxx
 * Get inventory balance with system vs actual comparison
 * System Qty: From inventory table
 * Actual Qty: From active pallets (1 pallet = 4 drums)
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get('branchId');

    if (!branchId) {
      return NextResponse.json(
        { error: 'Branch ID is required' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Get system inventory (from inventory table)
    const { data: systemInventory, error: invError } = await supabase
      .from('inventory')
      .select(`
        *,
        products(item_code, item_description),
        storage_locations(zone, bin)
      `)
      .eq('branch_id', branchId);

    if (invError) {
      return NextResponse.json({ error: 'Failed to fetch inventory' }, { status: 500 });
    }

    // Get actual quantity from pallets
    const { data: pallets, error: palletError } = await supabase
      .from('pallets')
      .select('*')
      .eq('branch_id', branchId)
      .in('status', ['AVAILABLE', 'RESERVED']); // Don't count PICKED/SHIPPED

    if (palletError) {
      return NextResponse.json({ error: 'Failed to fetch pallets' }, { status: 500 });
    }

    // Group pallets by product and location to get actual quantities
    const actualByProduct: Record<string, Record<string, number>> = {};
    if (pallets) {
      for (const pallet of pallets) {
        const key = `${pallet.product_id}`;
        const locationKey = `${pallet.location_id || 'unassigned'}`;
        if (!actualByProduct[key]) {
          actualByProduct[key] = {};
        }
        if (!actualByProduct[key][locationKey]) {
          actualByProduct[key][locationKey] = 0;
        }
        actualByProduct[key][locationKey] += pallet.quantity_drums;
      }
    }

    // Build balance report
    const balanceReport = (systemInventory || []).map((inv) => {
      const productId = inv.product_id;
      const locationId = inv.location_id || 'unassigned';
      const actualQty = actualByProduct[productId]?.[locationId] || 0;
      const systemQty = inv.quantity_available || 0;
      const variance = systemQty - actualQty;
      const variancePercent =
        systemQty > 0 ? Math.round((Math.abs(variance) / systemQty) * 100) : 0;

      return {
        id: inv.id,
        product_code: inv.products?.item_code,
        product_name: inv.products?.item_description,
        location: `${inv.storage_locations?.zone}-${inv.storage_locations?.bin}`,
        system_qty: systemQty,
        actual_qty: actualQty,
        variance: variance,
        variance_percent: variancePercent,
        expiry_date: inv.expiry_date,
        batch_number: inv.batch_number,
        quantity_reserved: inv.quantity_reserved || 0,
        quantity_picked: inv.quantity_picked || 0,
        status: variance === 0 ? 'OK' : variance > 0 ? 'OVERAGE' : 'SHORTAGE',
      };
    });

    // Calculate summary statistics
    const summary = {
      total_items: balanceReport.length,
      total_system_qty: balanceReport.reduce((sum, item) => sum + item.system_qty, 0),
      total_actual_qty: balanceReport.reduce((sum, item) => sum + item.actual_qty, 0),
      total_variance: balanceReport.reduce((sum, item) => sum + item.variance, 0),
      items_with_variance: balanceReport.filter(item => item.variance !== 0).length,
      items_with_shortage: balanceReport.filter(item => item.status === 'SHORTAGE').length,
      items_with_overage: balanceReport.filter(item => item.status === 'OVERAGE').length,
      balance_accuracy_percent:
        balanceReport.length > 0
          ? Math.round(
              ((balanceReport.length - balanceReport.filter(item => item.variance !== 0).length) /
                balanceReport.length) *
                100
            )
          : 100,
    };

    return NextResponse.json({
      success: true,
      data: {
        summary,
        items: balanceReport,
      },
    });
  } catch (error) {
    console.error('Error fetching inventory balance:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
