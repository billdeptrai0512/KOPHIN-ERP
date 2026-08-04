-- Sản xuất > Lệnh sản xuất: cột còn thiếu cho danh sách kiểu Pancake
-- (Người tạo / Mẫu mã + tab "Sản xuất một phần").

-- ponytail: text như debts.created_by (0014), material_issues.created_by
-- (0015) và material_stocktakes.created_by (0016).
alter table production_orders add column created_by text;

-- Cột "Mẫu mã": dialog cho chọn từng mẫu mã sản phẩm nhưng lệnh chỉ lưu
-- product_id nên mọi mẫu mã của cùng sản phẩm trông giống hệt nhau.
alter table production_orders add column product_variant_id uuid references product_variants(id);

-- draft = "Mới", in_progress = "Đang sản xuất", completed = "Hoàn thành",
-- cancelled = "Hủy"; thêm 'partial' cho tab "Sản xuất một phần".
-- ponytail: 'partial' chưa có writer — completeProductionOrder hiện chỉ
-- nhảy thẳng sang 'completed'. Tab lọc dùng trước, nhập một phần làm sau.
alter table production_orders drop constraint production_orders_status_check;
alter table production_orders add constraint production_orders_status_check
  check (status in ('draft', 'in_progress', 'partial', 'completed', 'cancelled'));
