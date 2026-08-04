-- Sản xuất > Xuất NPL: cột còn thiếu để bám theo UI Pancake
-- (Người tạo / Lệnh sản xuất / Tổng số tiền + bộ lọc trạng thái).

-- ponytail: created_by là text (tên/email người tạo) chứ không phải FK
-- auth.users — theo đúng tiền lệ debts.created_by ở 0014, để hiển thị mà
-- không phải join sang auth schema.
alter table material_issues add column created_by text;

-- Cột "Lệnh sản xuất #n" trên danh sách. Chưa có writer — phiếu xuất sinh
-- từ lệnh sản xuất sẽ set cột này khi trang Lệnh sản xuất được làm.
alter table material_issues add column production_order_id uuid references production_orders(id);

-- Giữ nguyên 'draft'/'confirmed' đang có dữ liệu (draft = "Mới",
-- confirmed = "Hoàn thành") và thêm 2 trạng thái Pancake còn thiếu, nên
-- không cần UPDATE dữ liệu cũ.
-- ponytail: 'received' ("Xưởng đã nhận") và 'cancelled' ("Đã huỷ") chưa có
-- writer — tab lọc dùng trước, action đổi trạng thái làm sau.
alter table material_issues drop constraint material_issues_status_check;
alter table material_issues add constraint material_issues_status_check
  check (status in ('draft', 'received', 'confirmed', 'cancelled'));

-- Giá vốn chốt lúc xác nhận (bình quân gia quyền của các lô bị trừ FIFO).
-- Không có cột này thì danh sách không tính được "Tổng số tiền" vì lô đã bị
-- trừ mất dấu.
alter table material_issue_lines add column unit_cost numeric(14,2);
