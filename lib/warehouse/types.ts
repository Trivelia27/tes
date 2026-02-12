// Warehouse Management System Types

export type Branch = {
  id: string;
  name: string;
  location: string;
  created_at: string;
};

export type InventoryMaster = {
  id: string;
  branch_id: string;
  item_code: string;
  item_description: string;
  unit_of_measure: string;
  quantity_on_hand: number;
  created_at: string;
  updated_at: string;
};

export type Pallet = {
  id: string;
  pallet_number: string;
  branch_id: string;
  item_code: string;
  quantity_per_pallet: number;
  current_quantity: number;
  created_at: string;
};

export type InboundOrder = {
  id: string;
  branch_id: string;
  order_number: string;
  item_code: string;
  quantity_expected: number;
  quantity_received: number;
  status: 'Dues In' | 'Goods Received' | 'Putaway' | 'Completed';
  receiving_date: string | null;
  created_at: string;
  updated_at: string;
};

export type OutboundOrder = {
  id: string;
  branch_id: string;
  order_number: string;
  item_code: string;
  quantity_requested: number;
  quantity_picked: number;
  quantity_shipped: number;
  status: 'Open' | 'Picking' | 'Picked' | 'Shipped';
  expiration_date: string | null;
  picking_date: string | null;
  created_at: string;
  updated_at: string;
};

export type PalletAllocation = {
  id: string;
  outbound_order_id: string;
  pallet_id: string;
  quantity_allocated: number;
  created_at: string;
};

export type StockAudit = {
  id: string;
  branch_id: string;
  item_code: string;
  system_quantity: number;
  actual_quantity: number;
  variance: number;
  audit_date: string;
  created_at: string;
};

export type AuditLog = {
  id: string;
  branch_id: string;
  table_name: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  record_id: string;
  old_values: Record<string, any>;
  new_values: Record<string, any>;
  user_id: string;
  created_at: string;
};

export type InventoryReport = {
  branch_id: string;
  item_code: string;
  item_description: string;
  system_quantity: number;
  actual_quantity: number;
  variance: number;
  variance_percentage: number;
  in_stock_pallets: number;
  in_picking_pallets: number;
  needs_attention: boolean;
};
