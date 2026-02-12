-- Warehouse Seed Data - Simple Version
-- Shell Indonesia Jakarta Branch

-- Step 1: Insert branches
INSERT INTO public.branches (name, location, manager_name, email) 
VALUES 
  ('Shell Indonesia - Jakarta', 'Jl. Sudirman No. 123, Jakarta', 'Ahmad Wijaya', 'jakarta@shell.id'),
  ('Shell Indonesia - Surabaya', 'Jl. Raya Darmo No. 456, Surabaya', 'Budi Santoso', 'surabaya@shell.id'),
  ('Shell Indonesia - Bandung', 'Jl. Braga No. 789, Bandung', 'Citra Dewi', 'bandung@shell.id')
ON CONFLICT (name) DO NOTHING;

-- Step 2: Insert products/items
INSERT INTO public.products (item_code, item_description, unit, qty_per_pallet)
VALUES
  ('SHELL-001', 'Shell Helix Ultra 5W-40', 'DRUM', 4),
  ('SHELL-002', 'Shell Helix HX7 10W-40', 'DRUM', 4),
  ('SHELL-003', 'Shell Tellus S2 V32', 'DRUM', 4),
  ('SHELL-004', 'Shell Corena S4 R 46', 'DRUM', 4),
  ('SHELL-005', 'Shell Alvania Grease EP 2', 'DRUM', 4)
ON CONFLICT (item_code) DO NOTHING;

-- Step 3: Insert storage locations
INSERT INTO public.storage_locations (branch_id, zone, bin, staging_id, capacity_units)
SELECT b.id, 'ZONE-A', 'BIN-001', 'STAGING-001', 100
FROM public.branches b WHERE b.name = 'Shell Indonesia - Jakarta'
ON CONFLICT (branch_id, zone, bin) DO NOTHING;

INSERT INTO public.storage_locations (branch_id, zone, bin, staging_id, capacity_units)
SELECT b.id, 'ZONE-A', 'BIN-002', 'STAGING-002', 100
FROM public.branches b WHERE b.name = 'Shell Indonesia - Jakarta'
ON CONFLICT (branch_id, zone, bin) DO NOTHING;

INSERT INTO public.storage_locations (branch_id, zone, bin, staging_id, capacity_units)
SELECT b.id, 'ZONE-B', 'BIN-003', 'STAGING-003', 100
FROM public.branches b WHERE b.name = 'Shell Indonesia - Jakarta'
ON CONFLICT (branch_id, zone, bin) DO NOTHING;

INSERT INTO public.storage_locations (branch_id, zone, bin, staging_id, capacity_units)
SELECT b.id, 'ZONE-B', 'BIN-004', 'STAGING-004', 100
FROM public.branches b WHERE b.name = 'Shell Indonesia - Jakarta'
ON CONFLICT (branch_id, zone, bin) DO NOTHING;

-- Step 4: Insert pallets - Get IDs from subqueries
INSERT INTO public.pallets (branch_id, product_id, pallet_number, quantity_drums, expiry_date, batch_number, status, location_id)
SELECT 
  (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta'),
  (SELECT id FROM public.products WHERE item_code = 'SHELL-001'),
  'PL-001-JAK', 4, '2025-06-30'::DATE, 'BATCH-001', 'AVAILABLE',
  (SELECT id FROM public.storage_locations WHERE branch_id = (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta') AND zone = 'ZONE-A' AND bin = 'BIN-001')
ON CONFLICT (pallet_number) DO NOTHING;

INSERT INTO public.pallets (branch_id, product_id, pallet_number, quantity_drums, expiry_date, batch_number, status, location_id)
SELECT 
  (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta'),
  (SELECT id FROM public.products WHERE item_code = 'SHELL-001'),
  'PL-002-JAK', 4, '2025-05-15'::DATE, 'BATCH-002', 'AVAILABLE',
  (SELECT id FROM public.storage_locations WHERE branch_id = (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta') AND zone = 'ZONE-A' AND bin = 'BIN-001')
ON CONFLICT (pallet_number) DO NOTHING;

INSERT INTO public.pallets (branch_id, product_id, pallet_number, quantity_drums, expiry_date, batch_number, status, location_id)
SELECT 
  (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta'),
  (SELECT id FROM public.products WHERE item_code = 'SHELL-002'),
  'PL-006-JAK', 4, '2025-06-01'::DATE, 'BATCH-006', 'AVAILABLE',
  (SELECT id FROM public.storage_locations WHERE branch_id = (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta') AND zone = 'ZONE-A' AND bin = 'BIN-001')
ON CONFLICT (pallet_number) DO NOTHING;

INSERT INTO public.pallets (branch_id, product_id, pallet_number, quantity_drums, expiry_date, batch_number, status, location_id)
SELECT 
  (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta'),
  (SELECT id FROM public.products WHERE item_code = 'SHELL-002'),
  'PL-007-JAK', 4, '2025-05-20'::DATE, 'BATCH-007', 'AVAILABLE',
  (SELECT id FROM public.storage_locations WHERE branch_id = (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta') AND zone = 'ZONE-A' AND bin = 'BIN-001')
ON CONFLICT (pallet_number) DO NOTHING;

-- Step 5: Insert inventory
INSERT INTO public.inventory (branch_id, product_id, location_id, quantity_available, expiry_date, batch_number)
SELECT 
  (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta'),
  (SELECT id FROM public.products WHERE item_code = 'SHELL-001'),
  (SELECT id FROM public.storage_locations WHERE branch_id = (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta') AND zone = 'ZONE-A' AND bin = 'BIN-001'),
  20, '2025-06-30'::DATE, 'BATCH-001-003'
ON CONFLICT (branch_id, product_id, location_id, expiry_date, batch_number) DO NOTHING;

INSERT INTO public.inventory (branch_id, product_id, location_id, quantity_available, expiry_date, batch_number)
SELECT 
  (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta'),
  (SELECT id FROM public.products WHERE item_code = 'SHELL-002'),
  (SELECT id FROM public.storage_locations WHERE branch_id = (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta') AND zone = 'ZONE-A' AND bin = 'BIN-001'),
  20, '2025-06-01'::DATE, 'BATCH-006-010'
ON CONFLICT (branch_id, product_id, location_id, expiry_date, batch_number) DO NOTHING;

-- Step 6: Insert inbound order
INSERT INTO public.inbound_orders (branch_id, order_number, po_number, supplier_name, status, received_date, received_by)
SELECT 
  (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta'),
  'PO-2024-001', 'PO-SHELL-001', 'PT Shell Supply', 'COMPLETED', (NOW() - INTERVAL '10 days')::DATE, 'Warehouse Staff'
ON CONFLICT (order_number) DO NOTHING;

-- Step 7: Insert inbound order items
INSERT INTO public.inbound_order_items (inbound_order_id, product_id, quantity_expected, quantity_received, quantity_stocked, expiry_date, status)
SELECT 
  (SELECT id FROM public.inbound_orders WHERE order_number = 'PO-2024-001'),
  (SELECT id FROM public.products WHERE item_code = 'SHELL-001'),
  100, 100, 100, '2025-06-30'::DATE, 'STOCKED'
ON CONFLICT DO NOTHING;

INSERT INTO public.inbound_order_items (inbound_order_id, product_id, quantity_expected, quantity_received, quantity_stocked, expiry_date, status)
SELECT 
  (SELECT id FROM public.inbound_orders WHERE order_number = 'PO-2024-001'),
  (SELECT id FROM public.products WHERE item_code = 'SHELL-002'),
  120, 120, 120, '2025-06-01'::DATE, 'STOCKED'
ON CONFLICT DO NOTHING;

-- Step 8: Insert outbound orders
INSERT INTO public.outbound_orders (branch_id, order_number, customer_code, customer_name, status, fefo_applied)
SELECT 
  (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta'),
  'SO-2024-001', 'CUST-001', 'PT Automotive Solution', 'PENDING', FALSE
ON CONFLICT (order_number) DO NOTHING;

INSERT INTO public.outbound_orders (branch_id, order_number, customer_code, customer_name, status, fefo_applied)
SELECT 
  (SELECT id FROM public.branches WHERE name = 'Shell Indonesia - Jakarta'),
  'SO-2024-002', 'CUST-002', 'PT Industrial Services', 'PENDING', FALSE
ON CONFLICT (order_number) DO NOTHING;

-- Step 9: Insert outbound items
INSERT INTO public.outbound_order_items (outbound_order_id, product_id, quantity_requested, status)
SELECT 
  (SELECT id FROM public.outbound_orders WHERE order_number = 'SO-2024-001'),
  (SELECT id FROM public.products WHERE item_code = 'SHELL-001'),
  15, 'PENDING'
ON CONFLICT DO NOTHING;

INSERT INTO public.outbound_order_items (outbound_order_id, product_id, quantity_requested, status)
SELECT 
  (SELECT id FROM public.outbound_orders WHERE order_number = 'SO-2024-002'),
  (SELECT id FROM public.products WHERE item_code = 'SHELL-002'),
  20, 'PENDING'
ON CONFLICT DO NOTHING;
