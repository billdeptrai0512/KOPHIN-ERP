-- Mẫu hoá đơn / phiếu giao hàng (feedback lần 3): logo và mã số thuế cửa hàng.
alter table app_settings
  add column if not exists shop_logo_url text,
  add column if not exists shop_tax_code text;
