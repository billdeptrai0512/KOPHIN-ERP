-- Sản xuất > Kiểm NPL: cột còn thiếu cho danh sách kiểu Pancake
-- (Người lập phiếu / Kiểm hàng lúc / Cập nhật cuối + bộ lọc trạng thái).

-- ponytail: created_by là text như debts.created_by (0014) và
-- material_issues.created_by (0015), khỏi join sang auth schema.
alter table material_stocktakes add column created_by text;

-- "Kiểm hàng lúc": dialog đã có ô nhập từ trước nhưng actions.ts phải bỏ đi
-- vì chưa có cột — thêm vào là ô đó mới thực sự lưu được.
alter table material_stocktakes add column checked_at timestamptz;

-- "Cập nhật cuối". ponytail: set tay trong actions.ts, không dựng trigger —
-- chỉ có 2 đường ghi và cả hai đều nằm trong file đó.
alter table material_stocktakes add column updated_at timestamptz not null default now();

-- in_progress = "Đang kiểm hàng", completed = "Đã kiểm hàng", giữ nguyên dữ
-- liệu cũ. ponytail: 'cancelled' chưa có writer — tab "Đã huỷ" dùng trước,
-- action huỷ phiếu làm sau, giống material_issues ở 0015.
alter table material_stocktakes drop constraint material_stocktakes_status_check;
alter table material_stocktakes add constraint material_stocktakes_status_check
  check (status in ('in_progress', 'completed', 'cancelled'));
