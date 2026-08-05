-- Đồng bộ 2 màn Sản phẩm (Sản phẩm / Nhà cung cấp) với Pancake. Bản song song
-- của 0018 (NPL) và 0019 (Kho hàng) cho phía danh mục sản phẩm.

-- ── Sản phẩm ───────────────────────────────────────────────────────────────

-- Cột "Video" trên danh sách và "Chất liệu" trong modal Thiết lập Sản phẩm.
-- Lưu URL như products.image_url (0019) / materials.image_url (0018), không
-- upload file. Chất liệu để text tự do y hệt materials.material_type (0007):
-- danh sách chọn được dựng từ chính các giá trị đã nhập.
alter table products add column video_url text;
alter table products add column material text;

-- Cột "Hình ảnh" của tab Mẫu mã, song song material_variants.image_url (0018).
alter table product_variants add column image_url text;

-- ── Tồn kho theo mẫu mã ────────────────────────────────────────────────────

-- Tab "Mẫu mã" của Pancake hiện tồn kho / có thể bán theo từng mẫu mã, mà
-- product_lots (0001) mới chỉ gắn tới product_id — đúng giới hạn đã ghi trong
-- lib/product-picks.ts. Thêm cột song song material_lots.material_variant_id.
--
-- ponytail: writer duy nhất hiện nay là lệnh sản xuất (chép
-- production_orders.product_variant_id sang lô thành phẩm, xem 0017). Phiếu
-- nhập hàng (0013) vẫn để null vì modal của nó chỉ chọn sản phẩm chứ chưa chọn
-- mẫu mã — lô null vẫn được tính vào tổng của sản phẩm, chỉ là không tách được
-- xuống từng mẫu mã, giống hệt cách NPL xử lý lô chưa gắn mẫu mã.
alter table product_lots add column product_variant_id uuid references product_variants(id);

-- ── Nhà cung cấp ───────────────────────────────────────────────────────────

-- Ô "Hình ảnh" trong modal Tạo nhà cung cấp (trước đó là nút Tải lên bị khoá).
alter table suppliers add column image_url text;
