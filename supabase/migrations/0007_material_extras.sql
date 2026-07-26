-- Extra fields for the "Thiết lập nguyên phụ liệu" modal, plus a spec
-- attribute list and a mẫu mã (variant/SKU) catalog for materials —
-- mirrors 0004_product_supplier_extras.sql's product_variants shape.

alter table materials
  add column category text,
  add column material_type text,
  add column supplier_id uuid references suppliers(id),
  add column note text,
  add column low_stock_alert boolean not null default false,
  add column low_stock_threshold numeric(12,3) not null default 0;

create table material_attributes (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references materials(id) on delete cascade,
  name text not null,
  value text not null,
  created_at timestamptz not null default now()
);

create table material_variants (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references materials(id) on delete cascade,
  code text unique not null,
  barcode text,
  cost_price numeric(12,2),
  sale_price numeric(12,2),
  created_at timestamptz not null default now()
);
