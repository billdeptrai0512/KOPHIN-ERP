-- Khách feedback: phiếu nhập/xuất NPL và lệnh sản xuất chưa chọn được kho/
-- xưởng thật, chỉ có 1 "Kho nguyên liệu" ngầm định (xem ghi chú ở
-- 0008_material_receipts_issues_stocktakes.sql). Thêm 2 bảng tối giản
-- (chỉ id + name) để có dropdown chọn thật, không làm phân cấp phức tạp vì
-- chưa cần.
create table warehouses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table workshops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

insert into warehouses (name) values ('Kho nguyên liệu');

alter table material_receipts add column warehouse_id uuid references warehouses(id);
alter table material_issues add column warehouse_id uuid references warehouses(id);

-- material_receipts got updated_at in 0018 but material_issues never did —
-- xuat-npl's edit-in-place / inline status change (mirroring nhap-npl) needs
-- it too.
alter table material_issues add column updated_at timestamptz not null default now();

-- Phiếu cũ đều ngầm định đi qua "Kho nguyên liệu" — trỏ về đúng dòng vừa seed
-- thay vì để trống, không thì bảng cũ hiện "—" dù thực tế luôn có 1 kho.
update material_receipts set warehouse_id = (select id from warehouses limit 1);
update material_issues set warehouse_id = (select id from warehouses limit 1);

alter table production_orders add column warehouse_id uuid references warehouses(id);
alter table production_orders add column material_warehouse_id uuid references warehouses(id);
alter table production_orders add column workshop_id uuid references workshops(id);
alter table production_orders add column assigned_staff_id uuid references auth.users(id);

update production_orders set warehouse_id = (select id from warehouses limit 1);
update production_orders set material_warehouse_id = (select id from warehouses limit 1);

do $$
declare t text;
begin
  foreach t in array array['warehouses', 'workshops'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy authenticated_all on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;
