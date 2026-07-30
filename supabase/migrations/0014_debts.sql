-- Tài chính > Công nợ: manually-recorded payable/receivable records,
-- separate from the v_customer_debt view (0001) which only ever computed
-- customer-side receivables off orders/payments. This table also covers
-- supplier-side payables.
create table debts (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  description text,
  kind text not null check (kind in ('phai_tra', 'phai_thu')),
  supplier_id uuid references suppliers(id),
  customer_id uuid references customers(id),
  check ((supplier_id is not null) <> (customer_id is not null)),
  -- ponytail: "Mã đơn hàng / Mã phiếu nhập" in the mockup — no writer yet
  -- (nothing links a debt to an order/receipt today), same as the
  -- unwritten 'cancelled' precedent in 0013's product_receipts.status.
  ref_code text,
  total_amount numeric(14,2) not null default 0,
  paid_amount numeric(14,2) not null default 0,
  due_date date,
  -- ponytail: no settlement flow built yet, so only 'chua_giao_dich' and
  -- 'da_huy' have writers today — the other two statuses exist for the
  -- "Thanh toán 1 phần" / "Đã giao dịch" tabs already in the mockup and
  -- will be driven by paid_amount once a "ghi nhận thanh toán" action lands.
  status text not null default 'chua_giao_dich'
    check (status in ('chua_giao_dich', 'thanh_toan_1_phan', 'da_giao_dich', 'da_huy')),
  created_by text,
  created_at timestamptz not null default now()
);

alter table debts enable row level security;
create policy authenticated_all on debts for all to authenticated using (true) with check (true);
