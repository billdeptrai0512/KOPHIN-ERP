-- Đồng bộ nốt nhóm màn Sản xuất > NPL với Pancake: bộ lọc trạng thái + các
-- cột còn thiếu của Nhập NPL, ảnh cho NPL/mẫu mã, và Thẻ + Trạng thái thanh
-- toán của Lệnh sản xuất.

-- ── Nhập NPL ───────────────────────────────────────────────────────────────

-- ponytail: created_by là text (tên/email người tạo) như debts.created_by
-- (0014), material_issues (0015), material_stocktakes (0016) — khỏi join sang
-- auth schema chỉ để hiển thị một cột.
alter table material_receipts add column created_by text;

-- "Cập nhật cuối". ponytail: phiếu nhập hiện chỉ có đường ghi duy nhất là
-- insert (nhap-npl/actions.ts không có luồng sửa phiếu), nên default now() là
-- đủ và cột này bằng created_at cho tới khi có action sửa/đổi trạng thái.
alter table material_receipts add column updated_at timestamptz not null default now();

-- Cột "Trạng thái công nợ" / "Mã công nợ" trên danh sách. ponytail: chưa nối
-- vào bảng debts (0014) — phiếu nhập vẫn chưa sinh công nợ NCC, xem ghi chú
-- đầu nhap-npl/actions.ts. Để text tự do trước; khi nào sinh công nợ thật thì
-- đổi debt_code thành FK sang debts.
alter table material_receipts add column debt_status text;
alter table material_receipts add column debt_code text;

-- Giữ nguyên dữ liệu đang có: draft = "Mới", confirmed = "Đã nhập hàng"
-- (confirm là lúc sinh material_lots + ghi warehouse_transactions).
-- ponytail: 'approved' ("Đã xác nhận" — duyệt phiếu nhưng hàng chưa về),
-- 'partial' ("Nhập một phần") và 'cancelled' ("Đã huỷ") chưa có writer — tab
-- lọc dùng trước, action đổi trạng thái làm sau, đúng tiền lệ 0015/0016/0017.
alter table material_receipts drop constraint material_receipts_status_check;
alter table material_receipts add constraint material_receipts_status_check
  check (status in ('draft', 'approved', 'partial', 'confirmed', 'cancelled'));

-- ── Ảnh NPL ────────────────────────────────────────────────────────────────

-- Cột "Ảnh" (danh sách NPL) và "Hình ảnh" (mẫu mã NPL, phiếu kiểm).
-- ponytail: lưu URL, không upload file — chưa dựng Supabase Storage bucket,
-- và mọi ảnh hiện có của xưởng đều đã nằm trên hosting sẵn.
alter table materials add column image_url text;
alter table material_variants add column image_url text;

-- ── Lệnh sản xuất ──────────────────────────────────────────────────────────

-- ponytail: cả hai cột này Pancake chỉ hiển thị, chưa có luồng ghi nào bên
-- mình — payment_status để text tự do (chưa nối sang payments), tags là mảng
-- text phẳng thay vì bảng thẻ riêng vì chưa có nhu cầu lọc/đổi tên thẻ.
alter table production_orders add column payment_status text;
alter table production_orders add column tags text[] not null default '{}';
