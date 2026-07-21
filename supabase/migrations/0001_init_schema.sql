-- Kophin ERP+MES — thin-slice schema with lot traceability
-- Money: numeric(14,2) · Quantity: numeric(12,3)

-- ============ Master data ============
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  created_at timestamptz not null default now()
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  created_at timestamptz not null default now()
);

create table materials ( -- NPL (nguyên phụ liệu)
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  unit text not null,
  created_at timestamptz not null default now()
);

create table products ( -- thành phẩm
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  unit text not null,
  sale_price numeric(12,2),
  created_at timestamptz not null default now()
);

create table boms ( -- định mức sản xuất
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  material_id uuid not null references materials(id),
  qty_per_unit numeric(12,4) not null,
  unique (product_id, material_id)
);

-- ============ Lots ============
create table material_lots (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references materials(id),
  lot_code text unique not null,
  supplier_id uuid references suppliers(id),
  quantity_received numeric(12,3) not null,
  quantity_remaining numeric(12,3) not null,
  unit_cost numeric(12,2),
  received_at date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

create table production_orders (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  product_id uuid not null references products(id),
  planned_qty numeric(12,3) not null,
  actual_qty numeric(12,3),
  status text not null default 'draft'
    check (status in ('draft','in_progress','completed','cancelled')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- UPSTREAM traceability: material lots consumed by a production order
create table production_order_consumptions (
  id uuid primary key default gen_random_uuid(),
  production_order_id uuid not null references production_orders(id) on delete cascade,
  material_lot_id uuid not null references material_lots(id),
  qty_consumed numeric(12,3) not null,
  created_at timestamptz not null default now()
);

create table product_lots (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  lot_code text unique not null,
  production_order_id uuid references production_orders(id),
  quantity_produced numeric(12,3) not null,
  quantity_remaining numeric(12,3) not null,
  produced_at date not null default current_date,
  created_at timestamptz not null default now()
);

-- ============ Warehouse ledger ============
create table warehouse_transactions (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('in','out','adjust')),
  material_lot_id uuid references material_lots(id),
  product_lot_id uuid references product_lots(id),
  quantity numeric(12,3) not null,
  transaction_type text not null
    check (transaction_type in ('receive','consume','produce','sell','adjust')),
  ref_table text,
  ref_id uuid,
  note text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  check (
    (material_lot_id is not null and product_lot_id is null) or
    (material_lot_id is null and product_lot_id is not null)
  )
);

-- ============ Sales & payments ============
create table orders (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  customer_id uuid not null references customers(id),
  order_date date not null default current_date,
  status text not null default 'confirmed'
    check (status in ('confirmed','cancelled')),
  total_amount numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

-- DOWNSTREAM traceability: product lot -> customer orders
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_lot_id uuid not null references product_lots(id),
  quantity numeric(12,3) not null,
  unit_price numeric(12,2) not null,
  line_total numeric(14,2) generated always as (quantity * unit_price) stored,
  created_at timestamptz not null default now()
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id),
  order_id uuid references orders(id),
  direction text not null check (direction in ('thu','chi')),
  amount numeric(14,2) not null,
  method text,
  paid_at date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

-- ============ Traceability views ============
create view v_product_lot_upstream as
select pl.id as product_lot_id, pl.lot_code as product_lot_code,
       po.code as production_order_code,
       ml.id as material_lot_id, ml.lot_code as material_lot_code,
       m.name as material_name, m.unit as material_unit,
       poc.qty_consumed, ml.received_at,
       s.name as supplier_name
from product_lots pl
join production_orders po on po.id = pl.production_order_id
join production_order_consumptions poc on poc.production_order_id = po.id
join material_lots ml on ml.id = poc.material_lot_id
join materials m on m.id = ml.material_id
left join suppliers s on s.id = ml.supplier_id;

create view v_product_lot_downstream as
select oi.product_lot_id, o.id as order_id, o.code as order_code, o.order_date, o.status,
       c.id as customer_id, c.name as customer_name,
       oi.quantity, oi.unit_price, oi.line_total
from order_items oi
join orders o on o.id = oi.order_id
join customers c on c.id = o.customer_id;

create view v_customer_debt as
select c.id as customer_id, c.name, c.phone,
  coalesce(sum(o.total_amount) filter (where o.status = 'confirmed'), 0) as total_ordered,
  coalesce((select sum(p.amount) from payments p where p.customer_id = c.id and p.direction = 'thu'), 0) as total_paid,
  coalesce(sum(o.total_amount) filter (where o.status = 'confirmed'), 0)
    - coalesce((select sum(p.amount) from payments p where p.customer_id = c.id and p.direction = 'thu'), 0) as debt_balance
from customers c
left join orders o on o.customer_id = c.id
group by c.id, c.name, c.phone;

-- ============ RLS: single-tenant, all authenticated staff full access ============
do $$
declare t text;
begin
  foreach t in array array[
    'suppliers','customers','materials','products','boms',
    'material_lots','production_orders','production_order_consumptions','product_lots',
    'warehouse_transactions','orders','order_items','payments'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy authenticated_all on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;
