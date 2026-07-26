-- Phiếu nhập / phiếu xuất / phiếu kiểm NPL: header + line-item entities,
-- replacing the old one-shot "insert a material_lots row" flow with a
-- draft/confirmed document (matches the "Thông tin chi tiết phiếu..."
-- modals). No warehouses table yet — single implicit "Kho nguyên liệu",
-- add warehouse_id + a warehouses table later if multi-kho is ever needed.

alter table material_lots
  add column material_variant_id uuid references material_variants(id);

create table material_receipts ( -- phiếu nhập NPL
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  supplier_id uuid references suppliers(id),
  kind text not null default 'dieu_chinh' check (kind in ('phieu_chi', 'dieu_chinh')),
  status text not null default 'draft' check (status in ('draft', 'confirmed')),
  shipping_fee numeric(14,2) not null default 0,
  discount numeric(14,2) not null default 0,
  note text,
  expected_at timestamptz,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create table material_receipt_lines (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references material_receipts(id) on delete cascade,
  material_id uuid not null references materials(id),
  material_variant_id uuid references material_variants(id),
  lot_code text not null,
  unit_cost numeric(12,2),
  quantity numeric(12,3) not null,
  note text
);

create table material_issues ( -- phiếu xuất NPL
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  supplier_id uuid references suppliers(id),
  status text not null default 'draft' check (status in ('draft', 'confirmed')),
  shipping_fee numeric(14,2) not null default 0,
  note text,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create table material_issue_lines (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references material_issues(id) on delete cascade,
  material_id uuid not null references materials(id),
  material_variant_id uuid references material_variants(id),
  quantity numeric(12,3) not null,
  note text
);

create table material_stocktakes ( -- phiếu kiểm NPL
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  note text,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table material_stocktake_lines (
  id uuid primary key default gen_random_uuid(),
  stocktake_id uuid not null references material_stocktakes(id) on delete cascade,
  material_id uuid not null references materials(id),
  material_variant_id uuid references material_variants(id),
  system_qty numeric(12,3) not null default 0,
  counted_qty numeric(12,3),
  note text
);

do $$
declare t text;
begin
  foreach t in array array[
    'material_receipts', 'material_receipt_lines',
    'material_issues', 'material_issue_lines',
    'material_stocktakes', 'material_stocktake_lines'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy authenticated_all on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;
