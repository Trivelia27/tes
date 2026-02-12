'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle } from 'lucide-react';
import type { OutboundOrder } from '@/lib/warehouse/types';

interface OutboundListProps {
  branchId: string;
  refreshTrigger?: number;
}

const statusColors = {
  'Open': 'bg-gray-100 text-gray-800',
  'Picking': 'bg-yellow-100 text-yellow-800',
  'Picked': 'bg-blue-100 text-blue-800',
  'Shipped': 'bg-green-100 text-green-800',
};

export function OutboundList({ branchId, refreshTrigger }: OutboundListProps) {
  const [orders, setOrders] = useState<OutboundOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const response = await fetch(`/api/warehouse/outbound?branchId=${branchId}`);
        if (!response.ok) throw new Error('Failed to fetch orders');
        const data = await response.json();
        setOrders(data);
      } catch (err) {
        console.error('[v0] Error fetching outbound orders:', err);
        setError(err instanceof Error ? err.message : 'Failed to load orders');
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [branchId, refreshTrigger]);

  const handlePickItems = async (orderId: string) => {
    setProcessingId(orderId);
    setError(null);
    try {
      const order = orders.find((o) => o.id === orderId);
      if (!order) return;

      const response = await fetch('/api/warehouse/outbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pick',
          outboundOrderId: orderId,
          quantityToRequest: order.quantity_requested,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to pick items');
      }

      // Refresh the list
      const fetchResponse = await fetch(`/api/warehouse/outbound?branchId=${branchId}`);
      const data = await fetchResponse.json();
      setOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setProcessingId(null);
    }
  };

  const handleShip = async (orderId: string) => {
    setProcessingId(orderId);
    setError(null);
    try {
      const response = await fetch('/api/warehouse/outbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ship',
          outboundOrderId: orderId,
        }),
      });

      if (!response.ok) throw new Error('Failed to ship order');

      // Refresh the list
      const fetchResponse = await fetch(`/api/warehouse/outbound?branchId=${branchId}`);
      const data = await fetchResponse.json();
      setOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return <Card className="p-6"><p className="text-gray-500">Loading outbound orders...</p></Card>;
  }

  if (orders.length === 0) {
    return <Card className="p-6"><p className="text-gray-500">No outbound orders yet</p></Card>;
  }

  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold mb-4">Outbound Orders (FEFO Picking)</h2>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md flex gap-2">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <div className="space-y-4">
        {orders.map((order) => (
          <div
            key={order.id}
            className="border rounded-lg p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex justify-between items-start mb-3">
              <div>
                <p className="font-semibold">{order.order_number}</p>
                <p className="text-sm text-gray-600">Item: {order.item_code}</p>
              </div>
              <Badge className={statusColors[order.status]}>
                {order.status}
              </Badge>
            </div>

            <div className="grid grid-cols-4 gap-4 mb-3 text-sm">
              <div>
                <p className="text-gray-600">Requested</p>
                <p className="font-semibold">{order.quantity_requested}</p>
              </div>
              <div>
                <p className="text-gray-600">Picked</p>
                <p className="font-semibold">{order.quantity_picked}</p>
              </div>
              <div>
                <p className="text-gray-600">Shipped</p>
                <p className="font-semibold">{order.quantity_shipped}</p>
              </div>
              <div>
                <p className="text-gray-600">Status Note</p>
                <p className="text-sm">
                  {order.status === 'Picked' && '✓ Ready to ship'}
                  {order.status === 'Open' && '○ Waiting to pick'}
                  {order.status === 'Picking' && '⟳ In picking process'}
                  {order.status === 'Shipped' && '✓ Completed'}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              {order.status === 'Open' && (
                <Button
                  size="sm"
                  onClick={() => handlePickItems(order.id)}
                  disabled={processingId === order.id}
                  variant="default"
                >
                  {processingId === order.id ? 'Picking...' : 'Pick Items (FEFO)'}
                </Button>
              )}
              {(order.status === 'Picking' || order.status === 'Picked') && (
                <Button
                  size="sm"
                  onClick={() => handleShip(order.id)}
                  disabled={processingId === order.id || order.quantity_picked === 0}
                  variant="default"
                >
                  {processingId === order.id ? 'Shipping...' : 'Ship Order'}
                </Button>
              )}
              {order.status === 'Shipped' && (
                <p className="text-sm text-green-600 font-medium">✓ Order shipped</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
