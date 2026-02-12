'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

interface OutboundFormProps {
  branchId: string;
  onSuccess?: () => void;
}

export function OutboundForm({ branchId, onSuccess }: OutboundFormProps) {
  const [formData, setFormData] = useState({
    order_number: '',
    item_code: '',
    quantity_requested: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const response = await fetch('/api/warehouse/outbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          branchId,
          orderData: {
            order_number: formData.order_number,
            item_code: formData.item_code,
            quantity_requested: parseInt(formData.quantity_requested),
          },
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create outbound order');
      }

      setSuccess(true);
      setFormData({ order_number: '', item_code: '', quantity_requested: '' });
      onSuccess?.();

      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold mb-4">Create Outbound Order</h2>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md flex gap-2">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-md">
          <p className="text-sm text-green-700">Outbound order created successfully (Status: Open)</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-sm font-medium block mb-1">Order Number</label>
          <Input
            type="text"
            placeholder="SO-2024-001"
            value={formData.order_number}
            onChange={(e) => setFormData({ ...formData, order_number: e.target.value })}
            required
          />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1">Item Code</label>
          <Input
            type="text"
            placeholder="SHELL-001"
            value={formData.item_code}
            onChange={(e) => setFormData({ ...formData, item_code: e.target.value })}
            required
          />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1">Quantity Requested (Drums)</label>
          <Input
            type="number"
            placeholder="50"
            value={formData.quantity_requested}
            onChange={(e) => setFormData({ ...formData, quantity_requested: e.target.value })}
            required
            min="1"
          />
        </div>

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? 'Creating...' : 'Create Outbound Order'}
        </Button>
      </form>

      <div className="mt-6 p-4 bg-blue-50 rounded-md border border-blue-200">
        <p className="text-sm text-blue-900">
          <strong>FEFO Method:</strong> When picking, system automatically picks from pallets with earliest expiration dates first.
          Picked items are immediately deducted from available inventory.
        </p>
      </div>
    </Card>
  );
}
