'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { AlertCircle, Mail, CheckCircle } from 'lucide-react';

interface ReportingPanelProps {
  branchId: string;
}

type ReportType = 'daily-inventory' | 'variance-alert' | 'picking-summary' | 'shipping-manifest';

interface ReportConfig {
  id: ReportType;
  name: string;
  description: string;
  icon: string;
}

const reportConfigs: ReportConfig[] = [
  {
    id: 'daily-inventory',
    name: 'Daily Inventory Report',
    description: 'Complete inventory status with system vs actual quantities',
    icon: '📊',
  },
  {
    id: 'variance-alert',
    name: 'Variance Alert',
    description: 'Alert for items with discrepancies between system and actual',
    icon: '⚠️',
  },
  {
    id: 'picking-summary',
    name: 'Picking Summary',
    description: 'Summary of all picked and shipped orders',
    icon: '📦',
  },
  {
    id: 'shipping-manifest',
    name: 'Shipping Manifest',
    description: 'Manifest of all shipped items',
    icon: '🚚',
  },
];

export function ReportingPanel({ branchId }: ReportingPanelProps) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState<ReportType | null>(null);
  const [success, setSuccess] = useState<ReportType | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendReport = async (reportType: ReportType) => {
    if (!email) {
      setError('Please enter an email address');
      return;
    }

    setLoading(reportType);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch('/api/warehouse/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: `send-${reportType}`,
          branchId,
          reportType,
          recipientEmail: email,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to send report');
      }

      const result = await response.json();
      setSuccess(reportType);

      // Reset success message after 5 seconds
      setTimeout(() => setSuccess(null), 5000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(null);
    }
  };

  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold mb-4 flex gap-2">
        <Mail className="w-5 h-5" />
        Email Reports & Notifications
      </h2>

      <div className="mb-6">
        <label className="text-sm font-medium block mb-2">Recipient Email</label>
        <Input
          type="email"
          placeholder="warehouse@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full"
        />
        <p className="text-xs text-gray-500 mt-1">
          Reports will be prepared and ready to send. Configure your email provider API key in environment variables.
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md flex gap-2">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <div className="space-y-3">
        {reportConfigs.map((config) => (
          <div
            key={config.id}
            className="border rounded-lg p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <p className="font-semibold text-sm">
                  <span className="text-lg mr-2">{config.icon}</span>
                  {config.name}
                </p>
                <p className="text-xs text-gray-600 mt-1">{config.description}</p>
              </div>
              <Button
                size="sm"
                onClick={() => sendReport(config.id)}
                disabled={loading === config.id || !email}
                variant={success === config.id ? 'default' : 'outline'}
              >
                {loading === config.id ? (
                  'Sending...'
                ) : success === config.id ? (
                  <>
                    <CheckCircle className="w-4 h-4 mr-1" />
                    Sent
                  </>
                ) : (
                  'Send'
                )}
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
        <h4 className="font-semibold text-blue-900 mb-2">Setup Instructions</h4>
        <p className="text-sm text-blue-800 mb-3">
          To enable actual email sending, configure one of these email providers:
        </p>
        <ul className="text-sm text-blue-800 space-y-1 ml-4">
          <li>
            <strong>Resend:</strong> Set RESEND_API_KEY in environment variables
          </li>
          <li>
            <strong>SendGrid:</strong> Set SENDGRID_API_KEY in environment variables
          </li>
          <li>
            <strong>AWS SES:</strong> Set AWS_SES_REGION and AWS credentials
          </li>
        </ul>
        <p className="text-xs text-blue-700 mt-3">
          Currently, reports are prepared but not sent. Update lib/warehouse/email-service.ts to integrate with your provider.
        </p>
      </div>

      <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
        <h4 className="font-semibold text-green-900 mb-2">Report Frequency Recommendations</h4>
        <ul className="text-sm text-green-800 space-y-1">
          <li>
            <strong>Daily Inventory:</strong> Send daily at end of shift (EOD)
          </li>
          <li>
            <strong>Variance Alert:</strong> Send immediately when variance detected
          </li>
          <li>
            <strong>Picking Summary:</strong> Send daily with picking activity
          </li>
          <li>
            <strong>Shipping Manifest:</strong> Send daily with shipped orders
          </li>
        </ul>
      </div>
    </Card>
  );
}
