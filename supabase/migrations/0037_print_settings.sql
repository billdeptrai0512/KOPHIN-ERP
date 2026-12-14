-- Mẫu in (feedback KOPOS mục V): thông tin cửa hàng in ở đầu hoá đơn bán hàng
-- và phiếu giao hàng, cùng lời chào cuối hoá đơn.
alter table app_settings
  add column shop_name text,
  add column shop_address text,
  add column shop_phone text,
  add column invoice_footer text;
