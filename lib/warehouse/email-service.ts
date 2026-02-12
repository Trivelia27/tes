// Email service for warehouse reporting
// This is a template that integrates with email providers like SendGrid, Resend, or Amazon SES

export type EmailReport = 'daily-inventory' | 'variance-alert' | 'picking-summary' | 'shipping-manifest';

export interface ReportEmailData {
  type: EmailReport;
  branchId: string;
  branchName: string;
  recipientEmail: string;
  data: Record<string, any>;
  timestamp: Date;
}

/**
 * Send warehouse report via email
 * Configure with your email provider in environment variables
 */
export async function sendWarehouseReport(reportData: ReportEmailData) {
  const { type, branchName, recipientEmail, data } = reportData;

  // Build email content based on report type
  let subject = '';
  let htmlContent = '';

  switch (type) {
    case 'daily-inventory':
      ({ subject, htmlContent } = buildDailyInventoryEmail(branchName, data));
      break;
    case 'variance-alert':
      ({ subject, htmlContent } = buildVarianceAlertEmail(branchName, data));
      break;
    case 'picking-summary':
      ({ subject, htmlContent } = buildPickingSummaryEmail(branchName, data));
      break;
    case 'shipping-manifest':
      ({ subject, htmlContent } = buildShippingManifestEmail(branchName, data));
      break;
  }

  // TODO: Implement actual email sending with your provider
  // Example with Resend (replace with your provider):
  // const response = await fetch('https://api.resend.com/emails', {
  //   method: 'POST',
  //   headers: {
  //     'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
  //     'Content-Type': 'application/json',
  //   },
  //   body: JSON.stringify({
  //     from: 'warehouse@company.com',
  //     to: recipientEmail,
  //     subject,
  //     html: htmlContent,
  //   }),
  // });

  console.log('[v0] Email report prepared:', {
    to: recipientEmail,
    subject,
    type,
    timestamp: reportData.timestamp,
  });

  return {
    success: true,
    message: `Report prepared and ready to send to ${recipientEmail}`,
    preview: htmlContent.substring(0, 500) + '...',
  };
}

function buildDailyInventoryEmail(branchName: string, data: any) {
  const { totalItems, totalSystemQty, totalActualQty, variance } = data;

  const subject = `Daily Inventory Report - ${branchName} - ${new Date().toLocaleDateString()}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; color: #333; }
          .header { background: #1e40af; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; }
          .section { margin: 20px 0; border: 1px solid #e5e7eb; padding: 15px; border-radius: 8px; }
          .metric { display: inline-block; margin: 10px 20px; }
          .value { font-size: 24px; font-weight: bold; color: #1e40af; }
          .label { font-size: 12px; color: #6b7280; text-transform: uppercase; }
          .table { width: 100%; border-collapse: collapse; }
          .table th { background: #f3f4f6; padding: 10px; text-align: left; }
          .table td { padding: 10px; border-bottom: 1px solid #e5e7eb; }
          .variance-ok { color: #059669; }
          .variance-warning { color: #dc2626; }
          .footer { background: #f9fafb; padding: 15px; text-align: center; font-size: 12px; color: #6b7280; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Daily Inventory Report</h1>
          <p>${branchName}</p>
        </div>
        <div class="content">
          <div class="section">
            <h2>Summary</h2>
            <div class="metric">
              <div class="label">Total Items</div>
              <div class="value">${totalItems}</div>
            </div>
            <div class="metric">
              <div class="label">System Qty</div>
              <div class="value">${totalSystemQty}</div>
            </div>
            <div class="metric">
              <div class="label">Actual Qty</div>
              <div class="value">${totalActualQty}</div>
            </div>
            <div class="metric">
              <div class="label">Total Variance</div>
              <div class="value ${variance === 0 ? 'variance-ok' : 'variance-warning'}">${variance > 0 ? '+' : ''}${variance}</div>
            </div>
          </div>

          <div class="section">
            <h2>Status</h2>
            <p>${variance === 0 ? '✓ Inventory is balanced' : '⚠ Variance detected - please review'}</p>
          </div>
        </div>
        <div class="footer">
          <p>Generated on ${new Date().toLocaleString()}</p>
          <p>Warehouse Management System - Automated Report</p>
        </div>
      </body>
    </html>
  `;

  return { subject, htmlContent };
}

function buildVarianceAlertEmail(branchName: string, data: any) {
  const { items, totalVariance } = data;

  const subject = `ALERT: Inventory Variance Detected - ${branchName}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; color: #333; }
          .header { background: #dc2626; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; }
          .section { margin: 20px 0; border: 1px solid #fee2e2; padding: 15px; border-radius: 8px; background: #fef2f2; }
          .table { width: 100%; border-collapse: collapse; }
          .table th { background: #fecaca; padding: 10px; text-align: left; }
          .table td { padding: 10px; border-bottom: 1px solid #fecaca; }
          .footer { background: #f9fafb; padding: 15px; text-align: center; font-size: 12px; color: #6b7280; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>⚠ Variance Alert</h1>
          <p>${branchName}</p>
        </div>
        <div class="content">
          <div class="section">
            <h2>Items Requiring Attention</h2>
            <table class="table">
              <tr>
                <th>Item Code</th>
                <th>Description</th>
                <th>System Qty</th>
                <th>Actual Qty</th>
                <th>Variance</th>
              </tr>
              ${items.map((item: any) => `
                <tr>
                  <td><strong>${item.item_code}</strong></td>
                  <td>${item.item_description}</td>
                  <td>${item.system_quantity}</td>
                  <td>${item.actual_quantity}</td>
                  <td style="color: ${item.variance > 0 ? '#059669' : '#dc2626'}">
                    ${item.variance > 0 ? '+' : ''}${item.variance}
                  </td>
                </tr>
              `).join('')}
            </table>
            <p><strong>Total Variance: ${totalVariance > 0 ? '+' : ''}${totalVariance}</strong></p>
          </div>

          <div class="section">
            <h2>Action Required</h2>
            <p>Please investigate the discrepancies and take corrective action. Check for:</p>
            <ul>
              <li>Picking errors</li>
              <li>Untracked stock movements</li>
              <li>Damage or obsolete items</li>
              <li>Data entry errors</li>
            </ul>
          </div>
        </div>
        <div class="footer">
          <p>Generated on ${new Date().toLocaleString()}</p>
          <p>Warehouse Management System - Alert Report</p>
        </div>
      </body>
    </html>
  `;

  return { subject, htmlContent };
}

function buildPickingSummaryEmail(branchName: string, data: any) {
  const { orders, totalPicked, totalShipped } = data;

  const subject = `Picking Summary - ${branchName} - ${new Date().toLocaleDateString()}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; color: #333; }
          .header { background: #1e40af; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; }
          .metric { display: inline-block; margin: 10px 20px; }
          .value { font-size: 24px; font-weight: bold; color: #1e40af; }
          .label { font-size: 12px; color: #6b7280; text-transform: uppercase; }
          .table { width: 100%; border-collapse: collapse; }
          .table th { background: #f3f4f6; padding: 10px; text-align: left; }
          .table td { padding: 10px; border-bottom: 1px solid #e5e7eb; }
          .footer { background: #f9fafb; padding: 15px; text-align: center; font-size: 12px; color: #6b7280; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Daily Picking Summary</h1>
          <p>${branchName}</p>
        </div>
        <div class="content">
          <div>
            <div class="metric">
              <div class="label">Orders Picked</div>
              <div class="value">${totalPicked}</div>
            </div>
            <div class="metric">
              <div class="label">Orders Shipped</div>
              <div class="value">${totalShipped}</div>
            </div>
          </div>

          <table class="table" style="margin-top: 20px;">
            <tr>
              <th>Order #</th>
              <th>Item Code</th>
              <th>Qty Requested</th>
              <th>Qty Picked</th>
              <th>Status</th>
            </tr>
            ${orders.map((order: any) => `
              <tr>
                <td><strong>${order.order_number}</strong></td>
                <td>${order.item_code}</td>
                <td>${order.quantity_requested}</td>
                <td>${order.quantity_picked}</td>
                <td>${order.status}</td>
              </tr>
            `).join('')}
          </table>
        </div>
        <div class="footer">
          <p>Generated on ${new Date().toLocaleString()}</p>
          <p>Warehouse Management System - Picking Report</p>
        </div>
      </body>
    </html>
  `;

  return { subject, htmlContent };
}

function buildShippingManifestEmail(branchName: string, data: any) {
  const { orders } = data;

  const subject = `Shipping Manifest - ${branchName} - ${new Date().toLocaleDateString()}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; color: #333; }
          .header { background: #059669; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; }
          .table { width: 100%; border-collapse: collapse; }
          .table th { background: #d1fae5; padding: 10px; text-align: left; }
          .table td { padding: 10px; border-bottom: 1px solid #d1fae5; }
          .footer { background: #f9fafb; padding: 15px; text-align: center; font-size: 12px; color: #6b7280; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Shipping Manifest</h1>
          <p>${branchName}</p>
        </div>
        <div class="content">
          <table class="table">
            <tr>
              <th>Order #</th>
              <th>Item Code</th>
              <th>Quantity</th>
              <th>Status</th>
              <th>Shipped Date</th>
            </tr>
            ${orders.map((order: any) => `
              <tr>
                <td><strong>${order.order_number}</strong></td>
                <td>${order.item_code}</td>
                <td>${order.quantity_shipped}</td>
                <td>${order.status}</td>
                <td>${order.updated_at ? new Date(order.updated_at).toLocaleDateString() : 'N/A'}</td>
              </tr>
            `).join('')}
          </table>
        </div>
        <div class="footer">
          <p>Generated on ${new Date().toLocaleString()}</p>
          <p>Warehouse Management System - Manifest Report</p>
        </div>
      </body>
    </html>
  `;

  return { subject, htmlContent };
}
