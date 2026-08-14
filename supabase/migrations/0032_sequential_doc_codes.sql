-- Khách feedback: ID của mọi chứng từ (đơn hàng, công nợ, phiếu xuất/nhập/
-- kiểm...) chỉ cần là số tăng dần, không cần ghép ngày-tháng + số ngẫu nhiên
-- như genDocCode() ở lib/utils.ts hiện tại. orders đã có sequence riêng
-- (order_code_seq, xem 0006) và 0031 (cùng đợt, chưa chạy) đã sinh mã theo
-- đúng dạng tăng dần rồi nên không cần đụng gì thêm ở đây. 8 bảng còn lại
-- đang sinh mã hoàn toàn ở phía app (không có sequence nào cả), nên thêm 1
-- sequence mỗi bảng + 1 RPC dùng chung để app gọi qua, thay vì viết lại 8 lần
-- cùng 3 dòng SQL.
create sequence debts_code_seq;
create sequence payments_code_seq;
create sequence material_receipts_code_seq;
create sequence material_issues_code_seq;
create sequence material_stocktakes_code_seq;
create sequence product_receipts_code_seq;
create sequence product_issues_code_seq;
create sequence product_stocktakes_code_seq;
create sequence production_orders_code_seq;

-- p_seq là tên sequence truyền vào dạng chuỗi (mỗi bảng 1 sequence riêng ở
-- trên) — execute format(...) vì nextval() không nhận tên sequence động qua
-- tham số thường.
create or replace function next_doc_code(p_prefix text, p_seq text)
returns text
language plpgsql
as $$
declare
  v_val bigint;
begin
  execute format('select nextval(%L)', p_seq) into v_val;
  return p_prefix || '-' || v_val;
end;
$$;

grant execute on function next_doc_code(text, text) to authenticated;
