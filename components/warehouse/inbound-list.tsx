'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { InboundOrder } from '@/lib/warehouse/types';

interface InboundListProps {
  branchId: string;
  refreshTrigger?: number;
}

const statusColors = {
  'Dues In': 'bg-yellow-100 text-yellow-800',
  'Goods Received': 'bg-blue-100 text-blue-800',
  'Putaway': 'bg-purple-100 text-purple-800',
  'Completed': 'bg-green-100 text-green-800',
};

export function InboundList({ branchId, refreshTrigger }: InboundListProps) {
  const [orders, setOrders] = useState<InboundOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const response = await fetch(`/api/warehouse/inbound?branchId=${branchId}`);
        if (!response.ok) throw new Error('Failed to fetch orders');
        const data = await response.json();
        setOrders(data);
      } catch (error) {
        console.error('[v0] Error fetching inbound orders:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [branchId, refreshTrigger]);

  const handleReceiveGoods = async (orderId: string) => {
    setProcessingId(orderId);
    try {
      const order = orders.find((o) => o.id === orderId);
      if (!order) return;

      const response = await fetch('/api/warehouse/inbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'receive',
          inboundOrderId: orderId,
          quantityReceived: order.quantity_expected - order.quantity_received,
          moveToPutaway: true,
        }),
      });

      if (!response.ok) throw new Error('Failed to receive goods');

      // Refresh the list
      const fetchResponse = await fetch(`/api/warehouse/inbound?branchId=${branchId}`);
      const data = await fetchResponse.json();
      setOrders(data);
    } catch (error) {
      console.error('[v0] Error receiving goods:', error);
    } finally {
      setProcessingId(null);
    }
  };

  const handleCompletePutaway = async (orderId: string) => {
    setProcessingId(orderId);
    try {
      const response = await fetch('/api/warehouse/inbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'completePutaway',
          inboundOrderId: orderId,
        }),
      });

      if (!response.ok) throw new Error('Failed to complete putaway');

      // Refresh the list
      const fetchResponse = await fetch(`/api/warehouse/inbound?branchId=${branchId}`);
      const data = await fetchResponse.json();
      setOrders(data);
    } catch (error) {
      console.error('[v0] Error completing putaway:', error);
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return <Card className="p-6"><p className="text-gray-500">Loading inbound orders...</p></Card>;
  }

  if (orders.length === 0) {
    return <Card className="p-6"><p className="text-gray-500">No inbound orders yet</p></Card>;
  }

  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold mb-4">Inbound Orders</h2>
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

            <div className="grid grid-cols-3 gap-4 mb-3 text-sm">
              <div>
                <p className="text-gray-600">Expected Qty</p>
                <p className="font-semibold">{order.quantity_expected}</p>
              </div>
              <div>
                <p className="text-gray-600">Received Qty</p>
                <p className="font-semibold">{order.quantity_received}</p>
              </div>
              <div>
                <p className="text-gray-600">Progress</p>
                <p className="font-semibold">
                  {Math.round((order.quantity_received / order.quantity_expected) * 100)}%
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              {order.status === 'Dues In' && (
                <Button
                  size="sm"
                  onClick={() => handleReceiveGoods(order.id)}
                  disabled={processingId === order.id}
                  variant="default"
                >
                  {processingId === order.id ? 'Processing...' : 'Receive Goods'}
                </Button>
              )}
              {order.status === 'Putaway' && (
                <Button
                  size="sm"
                  onClick={() => handleCompletePutaway(order.id)}
                  disabled={processingId === order.id}
                  variant="default"
                >
                  {processingId === order.id ? 'Processing...' : 'Complete Putaway'}
                </Button>
              )}
              {order.status === 'Goods Received' && (
                <p className="text-sm text-gray-600">Waiting for putaway completion</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
