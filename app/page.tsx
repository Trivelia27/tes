'use client';

import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BranchSelector } from '@/components/warehouse/branch-selector';
import { InboundForm } from '@/components/warehouse/inbound-form';
import { InboundList } from '@/components/warehouse/inbound-list';
import { OutboundForm } from '@/components/warehouse/outbound-form';
import { OutboundList } from '@/components/warehouse/outbound-list';
import { InventoryDashboard } from '@/components/warehouse/inventory-dashboard';
import { ReportingPanel } from '@/components/warehouse/reporting-panel';
import { Package, TrendingDown, TrendingUp, Mail } from 'lucide-react';

export default function WarehouseDashboard() {
  const [selectedBranch, setSelectedBranch] = useState<string>('');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleRefresh = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 flex gap-3 items-center">
                <Package className="w-8 h-8 text-blue-600" />
                Warehouse Management System
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Smart inventory with FEFO picking, real-time balance tracking, and automated reporting
              </p>
            </div>
          </div>

          {/* Branch Selector */}
          <div className="flex gap-4 items-end">
            <BranchSelector onBranchSelect={setSelectedBranch} value={selectedBranch} />
            <button
              onClick={handleRefresh}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
            >
              Refresh Data
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!selectedBranch ? (
          <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
            <Package className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-700 mb-2">Select a Branch</h2>
            <p className="text-slate-600">
              Choose a branch from the selector above to start managing warehouse operations
            </p>
          </div>
        ) : (
          <Tabs defaultValue="inventory" className="w-full">
            <TabsList className="grid w-full grid-cols-5 mb-8">
              <TabsTrigger value="inventory" className="flex gap-2">
                <Package className="w-4 h-4" />
                Inventory
              </TabsTrigger>
              <TabsTrigger value="inbound" className="flex gap-2">
                <TrendingUp className="w-4 h-4" />
                Inbound
              </TabsTrigger>
              <TabsTrigger value="outbound" className="flex gap-2">
                <TrendingDown className="w-4 h-4" />
                Outbound
              </TabsTrigger>
              <TabsTrigger value="reports" className="flex gap-2">
                <Mail className="w-4 h-4" />
                Reports
              </TabsTrigger>
              <TabsTrigger value="help" className="flex gap-2">
                ?
              </TabsTrigger>
            </TabsList>

            {/* Inventory Tab */}
            <TabsContent value="inventory">
              <InventoryDashboard branchId={selectedBranch} refreshTrigger={refreshTrigger} />
            </TabsContent>

            {/* Inbound Tab */}
            <TabsContent value="inbound">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <InboundForm branchId={selectedBranch} onSuccess={handleRefresh} />
                <div />
              </div>
              <div className="mt-6">
                <InboundList branchId={selectedBranch} refreshTrigger={refreshTrigger} />
              </div>
            </TabsContent>

            {/* Outbound Tab */}
            <TabsContent value="outbound">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <OutboundForm branchId={selectedBranch} onSuccess={handleRefresh} />
                <div />
              </div>
              <div className="mt-6">
                <OutboundList branchId={selectedBranch} refreshTrigger={refreshTrigger} />
              </div>
            </TabsContent>

            {/* Reports Tab */}
            <TabsContent value="reports">
              <ReportingPanel branchId={selectedBranch} />
            </TabsContent>

            {/* Help Tab */}
            <TabsContent value="help">
              <div className="space-y-6">
                <div className="bg-white p-6 rounded-lg border border-slate-200">
                  <h3 className="text-lg font-semibold mb-4">How This System Works</h3>
                  <div className="space-y-4 text-sm text-slate-700">
                    <div>
                      <h4 className="font-semibold text-slate-900 mb-1">Inbound Process (Receiving)</h4>
                      <p className="text-slate-600">
                        1. Create inbound order with item code and expected quantity (Status: "Dues In")
                        <br />
                        2. When goods arrive, click "Receive Goods" to update received quantity (Status: "Goods Received")
                        <br />
                        3. Complete putaway to move items into inventory (Status: "Completed")
                      </p>
                    </div>

                    <div>
                      <h4 className="font-semibold text-slate-900 mb-1">Outbound Process (FEFO Picking)</h4>
                      <p className="text-slate-600">
                        1. Create outbound order with item code and requested quantity (Status: "Open")
                        <br />
                        2. Click "Pick Items (FEFO)" to automatically pick from earliest expiration pallets first (Status: "Picking")
                        <br />
                        3. Once picked, click "Ship Order" to finalize (Status: "Shipped")
                        <br />
                        <strong className="text-slate-900">Note:</strong> Picked quantity immediately reduces available inventory
                      </p>
                    </div>

                    <div>
                      <h4 className="font-semibold text-slate-900 mb-1">Inventory Balance Tracking</h4>
                      <p className="text-slate-600">
                        • System Qty: Items in database from completed inbound orders
                        <br />
                        • Actual Qty: Items calculated from active pallets (1 pallet = 4 drums)
                        <br />
                        • Variance: Difference between system and actual (shows picking accuracy)
                        <br />
                        • Red items in Inventory tab need investigation
                      </p>
                    </div>

                    <div>
                      <h4 className="font-semibold text-slate-900 mb-1">FEFO (First Expired, First Out)</h4>
                      <p className="text-slate-600">
                        System automatically picks items with nearest expiration dates first.
                        This ensures older stock moves first, minimizing waste and complying with regulations.
                      </p>
                    </div>

                    <div>
                      <h4 className="font-semibold text-slate-900 mb-1">Pallet Tracking</h4>
                      <p className="text-slate-600">
                        Each pallet holds 4 drums. Inventory system tracks pallets, not individual drums.
                        Pallet quantities update when goods are received or picked.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
                  <h4 className="font-semibold text-blue-900 mb-2">Problem Fixes in This System</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>✓ Inbound "Dues In" → "Goods Received" → "Completed" workflow fixed</li>
                    <li>✓ Picked items (Status: "Picked") no longer counted in available stock</li>
                    <li>✓ FEFO implemented - earliest expiration picked first</li>
                    <li>✓ Pallet tracking integrated (1 pallet = 4 drums)</li>
                    <li>✓ System vs Actual balance reporting with variance calculation</li>
                    <li>✓ Real-time inventory updates on pick/receive</li>
                  </ul>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </div>
  );
}
