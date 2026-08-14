-- Thông tin xuất hóa đơn cho khách hàng: khách feedback là chưa có chỗ ghi tên
-- đơn vị / mã số thuế / địa chỉ xuất hóa đơn (khác địa chỉ giao hàng).
alter table customers
  add column invoice_company_name text,
  add column invoice_tax_code text,
  add column invoice_address text;
