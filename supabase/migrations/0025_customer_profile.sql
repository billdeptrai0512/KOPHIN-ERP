-- Modal hồ sơ khách hàng (bấm vào 1 dòng ở /khach-hang): các thẻ "Thông tin cá
-- nhân", "Thông tin mua hàng", "Nguồn khách", "Trao đổi" của Pancake. Những ô
-- còn lại trong modal (đơn hàng, công nợ, lịch sử thu chi, địa chỉ cũ) đã đọc
-- được từ orders/payments/debts nên không cần cột mới.

alter table customers
  add column cccd text,
  add column gender text check (gender in ('nam', 'nu', 'khac')),
  -- Giảm giá theo level: Pancake để công tắc này ngay cạnh cấp độ khách. Chưa
  -- có bảng cấp độ (level là text tự do, xem 0023) nên đây mới chỉ là cờ ghi
  -- nhận — chưa trừ tiền ở form bán hàng.
  add column level_discount boolean not null default false,
  add column tags text[] not null default '{}',
  -- "Nguồn khách" trong mockup là một danh sách có nút +, không phải 1 ô chọn,
  -- nên là mảng chứ không phải text.
  add column sources text[] not null default '{}';

-- Mã giới thiệu: mỗi khách một mã để khách khác nhập lúc tạo hồ sơ, "Số lần
-- giới thiệu" chính là số khách trỏ về mã đó qua referred_by.
alter table customers add column referral_code text;
update customers set referral_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)
  where referral_code is null;
alter table customers alter column referral_code set not null;
alter table customers alter column referral_code
  set default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
alter table customers add constraint customers_referral_code_key unique (referral_code);

alter table customers add column referred_by uuid references customers(id);

-- "Trao đổi": ghi chú nội bộ về khách, mỗi lần Enter là một dòng mới (không
-- phải 1 ô text ghi đè như customers.note sẽ là).
create table customer_notes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  content text not null,
  created_by text,
  created_at timestamptz not null default now()
);
create index customer_notes_customer_idx on customer_notes (customer_id, created_at desc);

alter table customer_notes enable row level security;
create policy authenticated_all on customer_notes for all to authenticated using (true) with check (true);
