-- Extra fields for the "Tạo nhà cung cấp" / "Tạo sản phẩm" modals, plus
-- product unit conversions and a lightweight variant (mẫu mã) catalog.
-- Variants are additive metadata only — product_lots/order_items keep
-- referencing products(id) directly, FIFO/lot tracking is untouched.

alter table suppliers
  add column code text,
  add column type text not null default 'san_pham' check (type in ('san_pham','npl')),
  add column status text not null default 'active' check (status in ('active','inactive')),
  add column description text,
  add column tags text[] not null default '{}',
  add column bank_name text,
  add column bank_account_holder text,
  add column bank_account_number text;

alter table products
  add column keyword text,
  add column product_type text not null default 'san_pham' check (product_type in ('san_pham','dich_vu')),
  add column description text,
  add column internal_note text,
  add column category text,
  add column tags text[] not null default '{}',
  add column supplier_id uuid references suppliers(id),
  add column purchase_link text,
  add column charge_by_weight boolean not null default false,
  add column hide_name_on_print boolean not null default false,
  add column low_stock_alert boolean not null default false,
  add column low_stock_threshold numeric(12,3) not null default 0,
  add column allow_negative_stock boolean not null default true,
  add column hide_on_order_print boolean not null default false;

create table product_units (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  unit_name text not null,
  conversion_factor numeric(12,4) not null,
  created_at timestamptz not null default now()
);

create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  code text unique not null,
  attribute_values jsonb not null default '{}',
  barcode text,
  cost_price numeric(12,2),
  sale_price numeric(12,2),
  weight_g numeric(12,2),
  length_cm numeric(12,2),
  width_cm numeric(12,2),
  height_cm numeric(12,2),
  created_at timestamptz not null default now()
);
