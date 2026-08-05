-- Đồng bộ 4 màn Kho hàng (Kiểm kho / Nhập hàng / Xuất hàng / Xuất – nhập kho)
-- với Pancake. Đây là bản song song của 0018 cho phía thành phẩm: cùng cách
-- đặt tên, cùng quy ước "thêm trạng thái trước, writer làm sau".

-- ── Kiểm kho ───────────────────────────────────────────────────────────────

-- Cột "Người lập phiếu" / "Cập nhật trạng thái" trên danh sách. created_by để
-- text (tên/email) như debts (0014), material_stocktakes (0016),
-- material_receipts (0018) — khỏi join sang auth schema chỉ để hiện một cột.
alter table product_stocktakes add column created_by text;
alter table product_stocktakes add column updated_at timestamptz not null default now();

-- ── Nhập hàng ──────────────────────────────────────────────────────────────

alter table product_receipts add column created_by text;
alter table product_receipts add column updated_at timestamptz not null default now();

-- Cột "Trạng thái công nợ" / "Mã công nợ". ponytail: chưa nối vào bảng debts
-- (0014) — phiếu nhập thành phẩm vẫn chưa sinh công nợ NCC, y hệt phía NPL.
alter table product_receipts add column debt_status text;
alter table product_receipts add column debt_code text;

-- Giữ nguyên nghĩa dữ liệu đang có: draft = "Mới", confirmed = "Đã nhập hàng"
-- (confirm là lúc sinh product_lots + ghi warehouse_transactions).
-- ponytail: 'approved' ("Đã xác nhận" — duyệt phiếu nhưng hàng chưa về) và
-- 'partial' ("Nhập một phần") chưa có writer, tab lọc dùng trước.
alter table product_receipts drop constraint product_receipts_status_check;
alter table product_receipts add constraint product_receipts_status_check
  check (status in ('draft', 'approved', 'partial', 'confirmed', 'cancelled'));

-- ── Xuất hàng ──────────────────────────────────────────────────────────────

alter table product_issues add column created_by text;

-- Cột "Thẻ". ponytail: mảng text phẳng thay vì bảng thẻ riêng, giống
-- suppliers.tags (0004) và production_orders.tags (0018); chưa có writer vì
-- Pancake chọn thẻ từ một danh mục thẻ mà bên mình chưa dựng.
alter table product_issues add column tags text[] not null default '{}';

-- ponytail: 'in_transit' back tab "Đang chuyển hàng"; chưa có writer, đúng
-- tiền lệ 'cancelled' của chính bảng này (0013).
alter table product_issues drop constraint product_issues_status_check;
alter table product_issues add constraint product_issues_status_check
  check (status in ('draft', 'confirmed', 'in_transit', 'cancelled'));

-- ── Ảnh sản phẩm ───────────────────────────────────────────────────────────

-- Cột "Hình ảnh" trong modal phiếu kiểm / phiếu xuất, song song
-- materials.image_url (0018). Lưu URL, không upload file.
alter table products add column image_url text;

-- ── Xuất – nhập kho ────────────────────────────────────────────────────────

-- Cột "Thời điểm" hiện giờ + người thao tác. ponytail: bảng đã có
-- created_by uuid references auth.users (0001) nhưng chưa writer nào ghi, và
-- đọc được tên từ đó thì phải join auth schema; thêm cột text song song cho
-- thống nhất với created_by của các bảng phiếu ở trên.
alter table warehouse_transactions add column created_by_name text;
