-- Nút "Thanh toán" ở modal công nợ mở thẳng modal thu chi; phiếu lập từ đó
-- trỏ về công nợ qua cột này. Có nó thì debts.paid_amount tính lại được từ
-- tổng các phiếu đã hoàn thành, và 2 trạng thái 'thanh_toan_1_phan' /
-- 'da_giao_dich' (0014) cuối cùng cũng có writer.
alter table payments add column debt_id uuid references debts(id);
create index payments_debt_idx on payments (debt_id);
