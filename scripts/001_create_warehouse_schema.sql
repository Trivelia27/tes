-- Warehouse Management System Schema for Shell Indonesia
-- Main tables for inventory, inbound, outbound, and tracking

-- 1. BRANCHES TABLE
CREATE TABLE IF NOT EXISTS public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  location TEXT NOT NULL,
  manager_name TEXT,
  phone TEXT,
  email TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. PRODUCTS TABLE (Master Item)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_code TEXT NOT NULL UNIQUE,
  item_description TEXT NOT NULL,
  unit TEXT DEFAULT 'DRUM',
  qty_per_pallet INTEGER DEFAULT 4,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. STORAGE LOCATIONS TABLE
CREATE TABLE IF NOT EXISTS public.storage_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  zone TEXT NOT NULL,
  bin TEXT NOT NULL,
  staging_id TEXT,
  capacity_units INTEGER DEFAULT 100,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(branch_id, zone, bin)
);

-- 4. INVENTORY TABLE (Current Stock by Location)
CREATE TABLE IF NOT EXISTS public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES public.storage_locations(id) ON DELETE CASCADE,
  quantity_available INTEGER DEFAULT 0,
  quantity_reserved INTEGER DEFAULT 0,
  quantity_picked INTEGER DEFAULT 0,
  expiry_date DATE NOT NULL,
  batch_number TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(branch_id, product_id, location_id, expiry_date, batch_number)
);

-- 5. PALLET TABLE (Track individual pallets)
CREATE TABLE IF NOT EXISTS public.pallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  pallet_number TEXT NOT NULL UNIQUE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity_drums INTEGER DEFAULT 4,
  expiry_date DATE NOT NULL,
  batch_number TEXT,
  status TEXT DEFAULT 'AVAILABLE', -- AVAILABLE, RESERVED, PICKED, SHIPPED
  location_id UUID REFERENCES public.storage_locations(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. INBOUND ORDERS TABLE
CREATE TABLE IF NOT EXISTS public.inbound_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL UNIQUE,
  po_number TEXT,
  supplier_name TEXT NOT NULL,
  status TEXT DEFAULT 'PENDING', -- PENDING, DUES_IN, GOODS_RECEIVED, STOCK_IN, COMPLETED
  received_date DATE,
  received_by TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. INBOUND ORDER ITEMS TABLE
CREATE TABLE IF NOT EXISTS public.inbound_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inbound_order_id UUID NOT NULL REFERENCES public.inbound_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity_expected INTEGER NOT NULL,
  quantity_received INTEGER DEFAULT 0,
  quantity_stocked INTEGER DEFAULT 0,
  expiry_date DATE NOT NULL,
  batch_number TEXT,
  location_id UUID REFERENCES public.storage_locations(id),
  status TEXT DEFAULT 'PENDING', -- PENDING, RECEIVED, STOCKED
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. OUTBOUND ORDERS TABLE
CREATE TABLE IF NOT EXISTS public.outbound_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL UNIQUE,
  customer_code TEXT,
  customer_name TEXT NOT NULL,
  status TEXT DEFAULT 'PENDING', -- PENDING, PICKING, PICKED, SHIPPED, COMPLETED
  fefo_applied BOOLEAN DEFAULT FALSE,
  shipped_date DATE,
  shipped_by TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 9. OUTBOUND ORDER ITEMS TABLE
CREATE TABLE IF NOT EXISTS public.outbound_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outbound_order_id UUID NOT NULL REFERENCES public.outbound_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity_requested INTEGER NOT NULL,
  quantity_allocated INTEGER DEFAULT 0,
  quantity_picked INTEGER DEFAULT 0,
  quantity_shipped INTEGER DEFAULT 0,
  status TEXT DEFAULT 'PENDING', -- PENDING, ALLOCATED, PICKED, SHIPPED
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 10. OUTBOUND PICK DETAILS TABLE (FEFO Implementation)
CREATE TABLE IF NOT EXISTS public.outbound_pick_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outbound_order_item_id UUID NOT NULL REFERENCES public.outbound_order_items(id) ON DELETE CASCADE,
  pallet_id UUID NOT NULL REFERENCES public.pallets(id) ON DELETE CASCADE,
  quantity_picked INTEGER NOT NULL,
  expiry_date DATE NOT NULL,
  batch_number TEXT,
  picked_date DATE,
  picked_by TEXT,
  fefo_rank INTEGER, -- 1 = earliest expiry (First Expired First Out)
  status TEXT DEFAULT 'PENDING', -- PENDING, PICKED, SHIPPED
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 11. STOCK MOVEMENT LOG TABLE (Audit Trail)
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL, -- INBOUND, OUTBOUND, ADJUSTMENT, DAMAGE
  reference_id UUID,
  reference_number TEXT,
  quantity_change INTEGER NOT NULL,
  from_location_id UUID REFERENCES public.storage_locations(id),
  to_location_id UUID REFERENCES public.storage_locations(id),
  expiry_date DATE,
  batch_number TEXT,
  recorded_by TEXT,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 12. REPORTS TABLE
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  report_type TEXT NOT NULL, -- INVENTORY_BALANCE, INBOUND_SUMMARY, OUTBOUND_SUMMARY, FEFO_STATUS
  report_date DATE NOT NULL,
  data JSONB,
  sent_to_email TEXT,
  sent_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 13. USERS/STAFF TABLE
CREATE TABLE IF NOT EXISTS public.staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  role TEXT NOT NULL, -- ADMIN, SUPERVISOR, WAREHOUSE_STAFF, MANAGER
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on all tables
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inbound_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inbound_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbound_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbound_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbound_pick_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

-- RLS Policies for BRANCHES (Admin only)
CREATE POLICY "admin_all_branches" ON public.branches
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND role = 'ADMIN'
    )
  );

CREATE POLICY "staff_view_own_branch" ON public.branches
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND branches.id = staff.branch_id
    )
  );

-- RLS Policies for PRODUCTS (Public read, authenticated write)
CREATE POLICY "anyone_read_products" ON public.products
  FOR SELECT USING (TRUE);

CREATE POLICY "admin_write_products" ON public.products
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND role IN ('ADMIN', 'SUPERVISOR')
    )
  );

-- RLS Policies for STORAGE LOCATIONS
CREATE POLICY "staff_view_own_branch_locations" ON public.storage_locations
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND storage_locations.branch_id = staff.branch_id
    )
  );

CREATE POLICY "admin_manage_locations" ON public.storage_locations
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND role IN ('ADMIN', 'SUPERVISOR')
    )
  );

-- RLS Policies for INVENTORY
CREATE POLICY "staff_view_own_branch_inventory" ON public.inventory
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND inventory.branch_id = staff.branch_id
    )
  );

CREATE POLICY "warehouse_staff_update_inventory" ON public.inventory
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND inventory.branch_id = staff.branch_id
        AND role IN ('ADMIN', 'SUPERVISOR', 'WAREHOUSE_STAFF')
    )
  );

-- RLS Policies for PALLETS
CREATE POLICY "staff_view_own_branch_pallets" ON public.pallets
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND pallets.branch_id = staff.branch_id
    )
  );

CREATE POLICY "warehouse_staff_manage_pallets" ON public.pallets
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND pallets.branch_id = staff.branch_id
        AND role IN ('ADMIN', 'SUPERVISOR', 'WAREHOUSE_STAFF')
    )
  );

-- RLS Policies for INBOUND ORDERS
CREATE POLICY "staff_view_own_branch_inbound" ON public.inbound_orders
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND inbound_orders.branch_id = staff.branch_id
    )
  );

CREATE POLICY "warehouse_staff_manage_inbound" ON public.inbound_orders
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND inbound_orders.branch_id = staff.branch_id
        AND role IN ('ADMIN', 'SUPERVISOR', 'WAREHOUSE_STAFF')
    )
  );

-- RLS Policies for INBOUND ORDER ITEMS
CREATE POLICY "staff_view_own_inbound_items" ON public.inbound_order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.inbound_orders io
      JOIN public.staff s ON io.branch_id = s.branch_id
      WHERE inbound_order_items.inbound_order_id = io.id
        AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "warehouse_staff_manage_inbound_items" ON public.inbound_order_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.inbound_orders io
      JOIN public.staff s ON io.branch_id = s.branch_id
      WHERE inbound_order_items.inbound_order_id = io.id
        AND s.user_id = auth.uid()
        AND s.role IN ('ADMIN', 'SUPERVISOR', 'WAREHOUSE_STAFF')
    )
  );

-- RLS Policies for OUTBOUND ORDERS
CREATE POLICY "staff_view_own_branch_outbound" ON public.outbound_orders
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND outbound_orders.branch_id = staff.branch_id
    )
  );

CREATE POLICY "warehouse_staff_manage_outbound" ON public.outbound_orders
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND outbound_orders.branch_id = staff.branch_id
        AND role IN ('ADMIN', 'SUPERVISOR', 'WAREHOUSE_STAFF')
    )
  );

-- RLS Policies for OUTBOUND ORDER ITEMS
CREATE POLICY "staff_view_own_outbound_items" ON public.outbound_order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.outbound_orders oo
      JOIN public.staff s ON oo.branch_id = s.branch_id
      WHERE outbound_order_items.outbound_order_id = oo.id
        AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "warehouse_staff_manage_outbound_items" ON public.outbound_order_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.outbound_orders oo
      JOIN public.staff s ON oo.branch_id = s.branch_id
      WHERE outbound_order_items.outbound_order_id = oo.id
        AND s.user_id = auth.uid()
        AND s.role IN ('ADMIN', 'SUPERVISOR', 'WAREHOUSE_STAFF')
    )
  );

-- RLS Policies for OUTBOUND PICK DETAILS
CREATE POLICY "staff_view_own_pick_details" ON public.outbound_pick_details
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.outbound_order_items ooi
      JOIN public.outbound_orders oo ON ooi.outbound_order_id = oo.id
      JOIN public.staff s ON oo.branch_id = s.branch_id
      WHERE outbound_pick_details.outbound_order_item_id = ooi.id
        AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "warehouse_staff_manage_pick_details" ON public.outbound_pick_details
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.outbound_order_items ooi
      JOIN public.outbound_orders oo ON ooi.outbound_order_id = oo.id
      JOIN public.staff s ON oo.branch_id = s.branch_id
      WHERE outbound_pick_details.outbound_order_item_id = ooi.id
        AND s.user_id = auth.uid()
        AND s.role IN ('ADMIN', 'SUPERVISOR', 'WAREHOUSE_STAFF')
    )
  );

-- RLS Policies for STOCK MOVEMENTS
CREATE POLICY "staff_view_own_branch_movements" ON public.stock_movements
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND stock_movements.branch_id = staff.branch_id
    )
  );

CREATE POLICY "warehouse_staff_log_movements" ON public.stock_movements
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND stock_movements.branch_id = staff.branch_id
        AND role IN ('ADMIN', 'SUPERVISOR', 'WAREHOUSE_STAFF')
    )
  );

-- RLS Policies for REPORTS
CREATE POLICY "staff_view_own_reports" ON public.reports
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND reports.branch_id = staff.branch_id
    )
  );

CREATE POLICY "admin_manage_reports" ON public.reports
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.staff
      WHERE user_id = auth.uid() AND role IN ('ADMIN', 'SUPERVISOR', 'MANAGER')
    )
  );

-- RLS Policies for STAFF
CREATE POLICY "admin_manage_staff" ON public.staff
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.staff s1
      WHERE s1.user_id = auth.uid() AND s1.role = 'ADMIN'
    )
  );

CREATE POLICY "view_own_profile" ON public.staff
  FOR SELECT USING (user_id = auth.uid());

-- Create indexes for performance
CREATE INDEX idx_inventory_branch ON public.inventory(branch_id);
CREATE INDEX idx_inventory_product ON public.inventory(product_id);
CREATE INDEX idx_inventory_expiry ON public.inventory(expiry_date);
CREATE INDEX idx_pallets_branch ON public.pallets(branch_id);
CREATE INDEX idx_pallets_expiry ON public.pallets(expiry_date);
CREATE INDEX idx_inbound_branch ON public.inbound_orders(branch_id);
CREATE INDEX idx_inbound_status ON public.inbound_orders(status);
CREATE INDEX idx_outbound_branch ON public.outbound_orders(branch_id);
CREATE INDEX idx_outbound_status ON public.outbound_orders(status);
CREATE INDEX idx_movements_branch ON public.stock_movements(branch_id);
CREATE INDEX idx_movements_date ON public.stock_movements(created_at);
CREATE INDEX idx_staff_user ON public.staff(user_id);
