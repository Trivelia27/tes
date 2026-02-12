'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, TrendingDown, TrendingUp } from 'lucide-react';
import type { InventoryReport } from '@/lib/warehouse/types';

interface InventoryDashboardProps {
  branchId: string;
  refreshTrigger?: number;
}

export function InventoryDashboard({ branchId, refreshTrigger }: InventoryDashboardProps) {
  const [inventory, setInventory] = useState<InventoryReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalVariance, setTotalVariance] = useState(0);

  useEffect(() => {
    const fetchInventory = async () => {
      try {
        const response = await fetch(
          `/api/warehouse/inventory?branchId=${branchId}&variance=true`
        );
        if (!response.ok) throw new Error('Failed to fetch inventory');
        const data = await response.json();
        setInventory(data);

        // Calculate total variance
        const variance = data.reduce((sum: number, item: InventoryReport) => sum + item.variance, 0);
        setTotalVariance(variance);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load inventory');
      } finally {
        setLoading(false);
      }
    };

    fetchInventory();
  }, [branchId, refreshTrigger]);

  if (loading) {
    return <Card className="p-6"><p className="text-gray-500">Loading inventory...</p></Card>;
  }

  if (error) {
    return (
      <Card className="p-6">
        <div className="flex gap-2 text-red-600">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p>{error}</p>
        </div>
      </Card>
    );
  }

  const itemsNeedingAttention = inventory.filter((item) => item.needs_attention);
  const totalSystemQty = inventory.reduce((sum, item) => sum + item.system_quantity, 0);
  const totalActualQty = inventory.reduce((sum, item) => sum + item.actual_quantity, 0);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-sm text-gray-600">Total Items</p>
          <p className="text-2xl font-bold">{inventory.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-gray-600">System Total Qty</p>
          <p className="text-2xl font-bold">{totalSystemQty}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-gray-600">Actual Total Qty</p>
          <p className="text-2xl font-bold">{totalActualQty}</p>
        </Card>
        <Card className={`p-4 ${totalVariance !== 0 ? 'bg-red-50' : 'bg-green-50'}`}>
          <p className="text-sm text-gray-600">Total Variance</p>
          <p className={`text-2xl font-bold ${totalVariance !== 0 ? 'text-red-600' : 'text-green-600'}`}>
            {totalVariance > 0 ? '+' : ''}{totalVariance}
          </p>
        </Card>
      </div>

      {/* Attention Needed */}
      {itemsNeedingAttention.length > 0 && (
        <Card className="p-6 border-red-200 bg-red-50">
          <h3 className="font-semibold text-red-900 mb-4 flex gap-2">
            <AlertCircle className="w-5 h-5" />
            Items Needing Attention ({itemsNeedingAttention.length})
          </h3>
          <div className="space-y-2">
            {itemsNeedingAttention.map((item) => (
              <div key={item.item_code} className="text-sm">
                <p className="font-medium">{item.item_code} - {item.item_description}</p>
                <p className="text-red-700">
                  Variance: {item.variance > 0 ? '+' : ''}{item.variance} units ({item.variance_percentage.toFixed(1)}%)
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Inventory Details */}
      <Card className="p-6">
        <h3 className="font-semibold mb-4">Detailed Inventory Report</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 border-b">
              <tr>
                <th className="text-left px-4 py-2">Item Code</th>
                <th className="text-left px-4 py-2">Description</th>
                <th className="text-right px-4 py-2">System Qty</th>
                <th className="text-right px-4 py-2">Actual Qty</th>
                <th className="text-right px-4 py-2">Variance</th>
                <th className="text-center px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {inventory.map((item) => (
                <tr key={item.item_code} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold">{item.item_code}</td>
                  <td className="px-4 py-3 text-gray-600">{item.item_description}</td>
                  <td className="text-right px-4 py-3">{item.system_quantity}</td>
                  <td className="text-right px-4 py-3">{item.actual_quantity}</td>
                  <td className="text-right px-4 py-3">
                    {item.variance !== 0 ? (
                      <span className={item.variance > 0 ? 'text-green-600' : 'text-red-600'}>
                        {item.variance > 0 ? '+' : ''}{item.variance}
                      </span>
                    ) : (
                      <span className="text-gray-500">0</span>
                    )}
                  </td>
                  <td className="text-center px-4 py-3">
                    {item.needs_attention ? (
                      <Badge className="bg-red-100 text-red-800">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        Check
                      </Badge>
                    ) : (
                      <Badge className="bg-green-100 text-green-800">✓ OK</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Balance Note */}
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-900">
          <strong>How It Works:</strong> System quantity tracks inventory in database. 
          Actual quantity is calculated from all active pallets. 
          Any variance indicates potential picking errors or untracked adjustments.
        </p>
      </div>
    </div>
  );
}
