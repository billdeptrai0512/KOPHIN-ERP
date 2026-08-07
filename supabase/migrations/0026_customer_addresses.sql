-- Nút + ở thẻ "Địa chỉ" trong modal hồ sơ: sổ địa chỉ nhập tay, trước đây chỉ
-- suy ra được từ địa chỉ mặc định + địa chỉ nhận hàng các đơn cũ.
--
-- Cột jsonb trên customers chứ không phải bảng riêng: mỗi khách vài địa chỉ,
-- và mọi trang đã select customers.* nên form bán hàng tự có sổ này mà không
-- cần thêm truy vấn hay chính sách RLS nào.
alter table customers add column addresses jsonb not null default '[]';
