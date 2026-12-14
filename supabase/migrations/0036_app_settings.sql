-- Cấu hình chung của xưởng (feedback KOPOS mục V): bắt đầu với tài khoản ngân
-- hàng nhận tiền, dùng để sinh mã VietQR trong mục Thanh toán của đơn hàng.
-- Đúng một dòng (id = 1) — thêm cột khi cần cấu hình mới.
create table app_settings (
  id int primary key default 1 check (id = 1),
  bank_bin text,
  bank_account text,
  bank_account_name text,
  updated_at timestamptz not null default now()
);

insert into app_settings (id) values (1);

alter table app_settings enable row level security;
create policy authenticated_all on app_settings for all to authenticated using (true) with check (true);
