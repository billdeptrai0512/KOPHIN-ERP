-- Kho hàng > Nhập hàng / Xuất hàng: receipts and issues for finished
-- products, parallel to material_receipts/material_issues (0008) but
-- against products/product_lots. product_lots gains supplier_id (provenance,
-- mirrors material_lots) and receipt_id (so "Còn trong kho" per receipt can
-- be read straight off product_lots instead of string-matching lot_code).

create table product_receipts (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  supplier_id uuid references suppliers(id),
  kind text not null default 'dieu_chinh' check (kind in ('phieu_chi', 'dieu_chinh')),
  -- ponytail: 'cancelled' has no writer yet (no cancel action built), same as
  -- orders.status — kept for schema completeness / manual ops, matching the
  -- "Đã huỷ" tab already present for don-hang.
  status text not null default 'draft' check (status in ('draft', 'confirmed', 'cancelled')),
  shipping_fee numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  note text,
  expected_at timestamptz,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create table product_receipt_lines (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references product_receipts(id) on delete cascade,
  product_id uuid not null references products(id),
  lot_code text not null,
  unit_cost numeric(12,2),
  quantity numeric(12,3) not null,
  note text
);

alter table product_lots
  add column supplier_id uuid references suppliers(id),
  add column receipt_id uuid references product_receipts(id);

create table product_issues (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  supplier_id uuid references suppliers(id),
  -- ponytail: 'cancelled' has no writer yet, same as product_receipts above.
  status text not null default 'draft' check (status in ('draft', 'confirmed', 'cancelled')),
  discount numeric(12,2) not null default 0,
  note text,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create table product_issue_lines (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references product_issues(id) on delete cascade,
  product_id uuid not null references products(id),
  unit_price numeric(12,2),
  quantity numeric(12,3) not null,
  note text
);

do $$
declare t text;
begin
  foreach t in array array['product_receipts', 'product_receipt_lines', 'product_issues', 'product_issue_lines'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy authenticated_all on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;
