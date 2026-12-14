-- Trạng thái "Đã thu tiền" (feedback KOPOS mục III.1): bước cuối sau "Gửi hàng
-- đi", khi đã thu đủ tiền đơn hàng.
-- 'received' không có trong migration nào nhưng DB thật đang có đơn mang trạng
-- thái này (DH-260727-0003) — giữ lại cho khỏi vỡ ràng buộc.
alter table orders drop constraint if exists orders_status_check;
alter table orders add constraint orders_status_check check (
  status in ('new','pending','priority','confirmed','packing','awaiting_shipment','shipped','paid','received','cancelled')
);
