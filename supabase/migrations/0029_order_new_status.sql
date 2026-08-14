-- Trạng thái "Mới" cho đơn vừa tạo — trước giờ đơn tạo xong nhảy thẳng lên
-- "Xác nhận đơn hàng" (default cũ 'confirmed'), không có bước phân biệt đơn
-- vừa lập với đơn nhân viên đã thật sự xác nhận, khác Pancake.
alter table orders drop constraint orders_status_check;
alter table orders add constraint orders_status_check check (
  status in ('new','pending','priority','confirmed','packing','awaiting_shipment','shipped','cancelled')
);
alter table orders alter column status set default 'new';
