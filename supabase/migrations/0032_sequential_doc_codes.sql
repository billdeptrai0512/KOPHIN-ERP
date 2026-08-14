-- Khách feedback: ID của mọi chứng từ (đơn hàng, công nợ, phiếu xuất/nhập/
-- kiểm...) chỉ cần là số tăng dần, không cần ghép ngày-tháng + số ngẫu nhiên
-- như genDocCode() ở lib/utils.ts hiện tại. orders đã có sequence riêng
-- (order_code_seq, xem 0006) — chỉ cần bỏ phần ngày-tháng/padding trong RPC.
-- 8 bảng còn lại đang sinh mã hoàn toàn ở phía app (không có sequence nào cả),
-- nên thêm 1 sequence mỗi bảng + 1 RPC dùng chung để app gọi qua, thay vì
-- viết lại 8 lần cùng 3 dòng SQL.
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

-- orders: bỏ phần ngày-tháng + zero-pad, giữ nguyên tiền tố DH- và sequence
-- đã có sẵn.
create or replace function create_sales_order(payload jsonb)
returns table (id uuid, code text)
language plpgsql
as $$
declare
  v_customer_id uuid;
  v_order_id uuid;
  v_code text;
  v_subtotal numeric(14,2) := 0;
  v_tax numeric(14,2) := 0;
  v_total numeric(14,2) := 0;
  v_line jsonb;
begin
  if coalesce(jsonb_array_length(payload->'lines'), 0) = 0 then
    raise exception 'Đơn hàng cần ít nhất 1 sản phẩm';
  end if;
  if coalesce(trim(payload->>'customerName'), '') = '' then
    raise exception 'Chưa nhập tên khách hàng';
  end if;

  for v_line in select * from jsonb_array_elements(payload->'lines')
  loop
    if (v_line->>'quantity')::numeric <= 0 then
      raise exception 'Số lượng "%" phải lớn hơn 0', v_line->>'product_name';
    end if;
    v_subtotal := v_subtotal + (v_line->>'quantity')::numeric * (v_line->>'unit_price')::numeric;
  end loop;

  v_customer_id := resolve_order_customer(payload);

  v_tax := case when (payload->>'applyTax')::boolean then round(v_subtotal * 0.08, 2) else 0 end;
  v_total := greatest(0,
    v_subtotal - (payload->>'discountAmount')::numeric
    + (payload->>'shippingFee')::numeric
    + (payload->>'surcharge')::numeric
    + v_tax);

  v_code := 'DH-' || nextval('order_code_seq')::text;

  insert into orders (
    code, customer_id, status, total_amount, subtotal, discount_amount, shipping_fee, surcharge,
    tax_amount, free_shipping, charge_return_fee_only, cash_received, bank_transfer_amount,
    payment_method,
    note_invoice, note_internal, note_print, assigned_staff_id, care_staff_id, tags,
    recipient_name, recipient_phone, recipient_address, expected_delivery_at, handover_deadline_at,
    shipping_unit, tracking_code, carrier_fee
  ) values (
    v_code, v_customer_id, payload->>'status', v_total, v_subtotal,
    (payload->>'discountAmount')::numeric, (payload->>'shippingFee')::numeric, (payload->>'surcharge')::numeric,
    v_tax, (payload->>'freeShipping')::boolean, (payload->>'chargeReturnFeeOnly')::boolean,
    (payload->>'cashReceived')::numeric, (payload->>'bankTransferAmount')::numeric,
    nullif(payload->>'paymentMethod', ''),
    nullif(payload->>'noteInvoice', ''), nullif(payload->>'noteInternal', ''), nullif(payload->>'notePrint', ''),
    nullif(payload->>'assignedStaffId', '')::uuid, nullif(payload->>'careStaffId', '')::uuid,
    coalesce((select array_agg(elem) from jsonb_array_elements_text(coalesce(payload->'tags', '[]'::jsonb)) elem), '{}'),
    nullif(payload->>'recipientName', ''), nullif(payload->>'recipientPhone', ''), nullif(payload->>'recipientAddress', ''),
    nullif(payload->>'expectedDeliveryAt', '')::date, nullif(payload->>'handoverDeadlineAt', '')::date,
    nullif(payload->>'shippingUnit', ''),
    nullif(payload->>'trackingCode', ''), nullif((payload->>'carrierFee')::numeric, 0)
  )
  returning orders.id into v_order_id;

  perform allocate_order_stock(v_order_id, v_code, payload->'lines', 'Xuất bán');

  return query select v_order_id, v_code;
end;
$$;
