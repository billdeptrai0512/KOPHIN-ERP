-- Kho hàng > Kiểm kho: stocktakes for finished products, parallel to
-- material_stocktakes (0008) but against products/product_lots instead of
-- materials/material_lots. product_lots has no variant granularity yet, so
-- lines are per-product only (see lib/product-picks.ts).

create table product_stocktakes (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  note text,
  -- ponytail: 'draft' (vs. material_stocktakes' plain in_progress/completed)
  -- and 'cancelled' back the "Đang tạo phiếu"/"Đã Huỷ" tabs on the kiểm kho
  -- list; 'cancelled' has no writer yet, same as product_receipts (0013).
  status text not null default 'draft'
    check (status in ('draft', 'in_progress', 'completed', 'cancelled')),
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table product_stocktake_lines (
  id uuid primary key default gen_random_uuid(),
  stocktake_id uuid not null references product_stocktakes(id) on delete cascade,
  product_id uuid not null references products(id),
  system_qty numeric(12,3) not null default 0,
  counted_qty numeric(12,3),
  note text
);

do $$
declare t text;
begin
  foreach t in array array['product_stocktakes', 'product_stocktake_lines'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy authenticated_all on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;
