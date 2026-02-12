import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/warehouse/reports/generate
 * Generate warehouse reports (Inventory Balance, Inbound Summary, Outbound Summary, FEFO Status)
 */
export async function POST(req: NextRequest) {
  try {
    const { branchId, reportType, sendEmail, recipientEmail } = await req.json();

    if (!branchId || !reportType) {
      return NextResponse.json(
        { error: 'Missing required fields: branchId, reportType' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    let reportData: any = {};

    switch (reportType) {
      case 'INVENTORY_BALANCE':
        reportData = await generateInventoryBalanceReport(supabase, branchId);
        break;
      case 'INBOUND_SUMMARY':
        reportData = await generateInboundSummary(supabase, branchId);
        break;
      case 'OUTBOUND_SUMMARY':
        reportData = await generateOutboundSummary(supabase, branchId);
        break;
      case 'FEFO_STATUS':
        reportData = await generateFEFOStatus(supabase, branchId);
        break;
      default:
        return NextResponse.json(
          { error: 'Unknown report type' },
          { status: 400 }
        );
    }

    // Save report to database
    const { data: savedReport, error: saveError } = await supabase
      .from('reports')
      .insert({
        branch_id: branchId,
        report_type: reportType,
        report_date: new Date().toISOString().split('T')[0],
        data: reportData,
        sent_to_email: sendEmail ? recipientEmail : null,
        sent_at: sendEmail ? new Date().toISOString() : null,
      })
      .select()
      .single();

    if (saveError) {
      return NextResponse.json({ error: 'Failed to save report' }, { status: 500 });
    }

    // Send email if requested
    if (sendEmail && recipientEmail) {
      await sendReportEmail(reportType, reportData, recipientEmail, branchId);
    }

    return NextResponse.json({
      success: true,
      message: `${reportType} report generated successfully`,
      data: {
        reportId: savedReport.id,
        reportType,
        generatedAt: new Date().toISOString(),
        data: reportData,
        emailSent: sendEmail ? true : false,
      },
    });
  } catch (error) {
    console.error('Error generating report:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function generateInventoryBalanceReport(supabase: any, branchId: string) {
  const { data: inventory } = await supabase
    .from('inventory')
    .select(`
      *,
      products(item_code, item_description),
      storage_locations(zone, bin)
    `)
    .eq('branch_id', branchId);

  const { data: pallets } = await supabase
    .from('pallets')
    .select('*')
    .eq('branch_id', branchId)
    .in('status', ['AVAILABLE', 'RESERVED']);

  const actualByProduct: Record<string, number> = {};
  (pallets || []).forEach(p => {
    actualByProduct[p.product_id] = (actualByProduct[p.product_id] || 0) + p.quantity_drums;
  });

  const items = (inventory || []).map(inv => ({
    product: inv.products?.item_code,
    description: inv.products?.item_description,
    system_qty: inv.quantity_available,
    actual_qty: actualByProduct[inv.product_id] || 0,
    variance: (inv.quantity_available || 0) - (actualByProduct[inv.product_id] || 0),
  }));

  return {
    report_title: 'Inventory Balance Report',
    generated_at: new Date().toISOString(),
    branch_id: branchId,
    total_items: items.length,
    total_system_qty: items.reduce((sum, i) => sum + i.system_qty, 0),
    total_actual_qty: items.reduce((sum, i) => sum + i.actual_qty, 0),
    items,
  };
}

async function generateInboundSummary(supabase: any, branchId: string) {
  const { data: inboundOrders } = await supabase
    .from('inbound_orders')
    .select(`
      *,
      inbound_order_items(*)
    `)
    .eq('branch_id', branchId)
    .order('created_at', { ascending: false });

  const summary = {
    report_title: 'Inbound Orders Summary',
    generated_at: new Date().toISOString(),
    branch_id: branchId,
    total_orders: inboundOrders?.length || 0,
    by_status: {
      pending: inboundOrders?.filter(o => o.status === 'PENDING').length || 0,
      dues_in: inboundOrders?.filter(o => o.status === 'DUES_IN').length || 0,
      goods_received: inboundOrders?.filter(o => o.status === 'GOODS_RECEIVED').length || 0,
      completed: inboundOrders?.filter(o => o.status === 'COMPLETED').length || 0,
    },
    orders: inboundOrders?.map(o => ({
      order_number: o.order_number,
      po_number: o.po_number,
      supplier: o.supplier_name,
      status: o.status,
      items: o.inbound_order_items?.length || 0,
      received_date: o.received_date,
    })) || [],
  };

  return summary;
}

async function generateOutboundSummary(supabase: any, branchId: string) {
  const { data: outboundOrders } = await supabase
    .from('outbound_orders')
    .select(`
      *,
      outbound_order_items(*)
    `)
    .eq('branch_id', branchId)
    .order('created_at', { ascending: false });

  const summary = {
    report_title: 'Outbound Orders Summary',
    generated_at: new Date().toISOString(),
    branch_id: branchId,
    total_orders: outboundOrders?.length || 0,
    by_status: {
      pending: outboundOrders?.filter(o => o.status === 'PENDING').length || 0,
      picking: outboundOrders?.filter(o => o.status === 'PICKING').length || 0,
      picked: outboundOrders?.filter(o => o.status === 'PICKED').length || 0,
      shipped: outboundOrders?.filter(o => o.status === 'SHIPPED').length || 0,
    },
    fefo_applied: outboundOrders?.filter(o => o.fefo_applied).length || 0,
    orders: outboundOrders?.map(o => ({
      order_number: o.order_number,
      customer: o.customer_name,
      status: o.status,
      items: o.outbound_order_items?.length || 0,
      fefo_applied: o.fefo_applied,
      shipped_date: o.shipped_date,
    })) || [],
  };

  return summary;
}

async function generateFEFOStatus(supabase: any, branchId: string) {
  const { data: pallets } = await supabase
    .from('pallets')
    .select('*')
    .eq('branch_id', branchId)
    .eq('status', 'AVAILABLE')
    .order('expiry_date', { ascending: true });

  const expiringItems = (pallets || []).filter(p => {
    const expiryDate = new Date(p.expiry_date);
    const today = new Date();
    const daysUntilExpiry = Math.floor(
      (expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
    return daysUntilExpiry <= 90; // Items expiring within 90 days
  });

  return {
    report_title: 'FEFO Status Report',
    generated_at: new Date().toISOString(),
    branch_id: branchId,
    total_active_pallets: pallets?.length || 0,
    expiring_soon_count: expiringItems.length,
    critical_expiring: expiringItems.filter(p => {
      const daysUntilExpiry = Math.floor(
        (new Date(p.expiry_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
      );
      return daysUntilExpiry <= 30;
    }).length,
    expiring_items: expiringItems.slice(0, 20).map(p => ({
      pallet_number: p.pallet_number,
      expiry_date: p.expiry_date,
      quantity: p.quantity_drums,
      days_until_expiry: Math.floor(
        (new Date(p.expiry_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
      ),
    })),
  };
}

async function sendReportEmail(reportType: string, reportData: any, email: string, branchId: string) {
  try {
    // This is a placeholder for email sending
    // In production, integrate with SendGrid, AWS SES, or similar service
    console.log(`[Email] Report sent to ${email}`);
    console.log(`Report Type: ${reportType}`);
    console.log(`Data:`, reportData);
    
    // Example: You would call your email service here
    // await emailService.sendReport(email, reportType, reportData);
  } catch (error) {
    console.error('Error sending email:', error);
  }
}
