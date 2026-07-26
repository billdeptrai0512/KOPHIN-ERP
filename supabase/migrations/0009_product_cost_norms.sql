-- Per-product overhead costs shown on the "Thêm định mức nguyên phụ liệu -
-- BOM" modal, alongside the existing boms(material qty) table.

alter table products
  add column processing_cost numeric(12,2),
  add column depreciation_cost numeric(12,2),
  add column outside_service_cost numeric(12,2);
