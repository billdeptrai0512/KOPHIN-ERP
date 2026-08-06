-- Tài chính > Thu chi và Khách hàng: bổ sung cột cho các bảng theo Pancake.
-- Công nợ (0014) đã khớp sẵn nên không đụng tới.

-- ── Thu chi (payments) ────────────────────────────────────────────────────
-- Cột "ID" của Pancake: phiếu thu chi trước đây không có mã, danh sách chỉ
-- hiển thị được khách hàng/đơn nên không tra cứu hay đối chiếu được phiếu nào.
alter table payments add column code text;

with numbered as (
  select id,
    'PTC-' || to_char(created_at, 'YYMMDD') || '-' ||
      lpad((row_number() over (partition by created_at::date order by created_at, id))::text, 3, '0') as new_code
  from payments
)
update payments p set code = n.new_code from numbered n where p.id = n.id;

-- Backfill xong mới ràng buộc, không thì các dòng cũ vi phạm ngay.
alter table payments alter column code set not null;
alter table payments add constraint payments_code_key unique (code);

-- Tabs "Nháp / Đã thu / Đã chi / Đã hủy / Đã xóa": thu hay chi vẫn đọc từ
-- cột direction sẵn có, status chỉ mô tả vòng đời phiếu — 2 tab "Đã thu" và
-- "Đã chi" là (status = 'hoan_thanh') giao với direction, không phải trạng
-- thái riêng, để không có 2 nguồn sự thật cho cùng một chuyện.
--
-- ponytail: mọi phiếu đang có đều là tiền đã thực nhận/chi nên backfill
-- 'hoan_thanh'; 'nhap'/'da_huy'/'da_xoa' chưa có luồng ghi, giống tiền lệ
-- 'cancelled' ở product_receipts (0013) — tab vẫn hiện để đúng mockup.
alter table payments add column status text not null default 'hoan_thanh'
  check (status in ('nhap', 'hoan_thanh', 'da_huy', 'da_xoa'));

alter table payments add column tags text[] not null default '{}';
alter table payments add column created_by text;

-- ── Khách hàng (customers) ────────────────────────────────────────────────
-- Segmented "Tất cả / Bán sỉ / Bán lẻ" + các cột hồ sơ khách trong mockup.
alter table customers
  add column customer_type text not null default 'ban_le'
    check (customer_type in ('ban_si', 'ban_le')),
  add column status text not null default 'active'
    check (status in ('active', 'inactive')),
  -- Cấp độ khách hàng: Pancake cho tự đặt tên cấp, chưa có bảng cấp riêng
  -- nên để text tự do như products.category (0004).
  add column level text,
  add column assigned_staff_id uuid references auth.users(id),
  add column birthday date,
  add column created_by text;

-- Cột "Đơn hoàn" của Pancake không có nguồn: hệ thống chưa có khái niệm đơn
-- hoàn/trả hàng (orders.status dừng ở 'shipped', không có 'returned'), nên
-- màn Khách hàng để trống cột đó cho tới khi có luồng trả hàng thật.
