-- Ô "Khách hàng" trong form bán hàng giờ chọn được khách có sẵn, nên payload
-- mang theo customerId. Trước đó cả create_sales_order lẫn update_sales_order
-- chỉ dò khách theo số điện thoại: khách trùng tên nhưng chưa có SĐT (hoặc
-- sửa SĐT trong lúc sửa đơn) sẽ bị tạo thành bản ghi khách mới, làm công nợ
-- và lịch sử mua tách đôi.
--
-- Thứ tự ưu tiên mới: customerId (người dùng chọn đích danh) > dò theo SĐT >
-- tạo khách mới. Chọn đích danh vẫn đồng bộ lại tên/SĐT/email theo ô đã nhập.
create or replace function resolve_order_customer(payload jsonb)
returns uuid
language plpgsql
as $$
declare
  v_customer_id uuid;
  v_phone text;
begin
  v_customer_id := nullif(payload->>'customerId', '')::uuid;
  v_phone := nullif(trim(payload->>'customerPhone'), '');

  if v_customer_id is not null then
    -- Khách đã bị xoá giữa chừng thì bỏ qua id, rơi về nhánh dò SĐT/tạo mới.
    if not exists (select 1 from customers c where c.id = v_customer_id) then
      v_customer_id := null;
    end if;
  end if;

  if v_customer_id is null and v_phone is not null then
    select c.id into v_customer_id from customers c where c.phone = v_phone;
  end if;

  if v_customer_id is not null then
    update customers
      set name = trim(payload->>'customerName'),
          phone = coalesce(v_phone, phone),
          email = coalesce(nullif(trim(payload->>'customerEmail'), ''), email)
      where customers.id = v_customer_id;
  else
    insert into customers (name, phone, email)
    values (trim(payload->>'customerName'), v_phone, nullif(trim(payload->>'customerEmail'), ''))
    returning customers.id into v_customer_id;
  end if;

  return v_customer_id;
end;
$$;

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

  v_code := 'DH-' || to_char(now(), 'YYMMDD') || '-' || lpad(nextval('order_code_seq')::text, 4, '0');

  insert into orders (
    code, customer_id, status, total_amount, subtotal, discount_amount, shipping_fee, surcharge,
    tax_amount, free_shipping, charge_return_fee_only, cash_received, bank_transfer_amount,
    note_invoice, note_internal, note_print, assigned_staff_id, care_staff_id, tags,
    recipient_name, recipient_phone, recipient_address, expected_delivery_at, shipping_unit,
    tracking_code, carrier_fee
  ) values (
    v_code, v_customer_id, payload->>'status', v_total, v_subtotal,
    (payload->>'discountAmount')::numeric, (payload->>'shippingFee')::numeric, (payload->>'surcharge')::numeric,
    v_tax, (payload->>'freeShipping')::boolean, (payload->>'chargeReturnFeeOnly')::boolean,
    (payload->>'cashReceived')::numeric, (payload->>'bankTransferAmount')::numeric,
    nullif(payload->>'noteInvoice', ''), nullif(payload->>'noteInternal', ''), nullif(payload->>'notePrint', ''),
    nullif(payload->>'assignedStaffId', '')::uuid, nullif(payload->>'careStaffId', '')::uuid,
    coalesce((select array_agg(elem) from jsonb_array_elements_text(coalesce(payload->'tags', '[]'::jsonb)) elem), '{}'),
    nullif(payload->>'recipientName', ''), nullif(payload->>'recipientPhone', ''), nullif(payload->>'recipientAddress', ''),
    nullif(payload->>'expectedDeliveryAt', '')::date, nullif(payload->>'shippingUnit', ''),
    nullif(payload->>'trackingCode', ''), nullif((payload->>'carrierFee')::numeric, 0)
  )
  returning orders.id into v_order_id;

  perform allocate_order_stock(v_order_id, v_code, payload->'lines', 'Xuất bán');

  return query select v_order_id, v_code;
end;
$$;

create or replace function update_sales_order(p_order_id uuid, payload jsonb)
returns void
language plpgsql
as $$
declare
  v_status text;
  v_code text;
  v_customer_id uuid;
  v_subtotal numeric(14,2) := 0;
  v_tax numeric(14,2) := 0;
  v_total numeric(14,2) := 0;
  v_line jsonb;
begin
  select status, code into v_status, v_code from orders where id = p_order_id for update;
  if not found then
    raise exception 'Không tìm thấy đơn hàng';
  end if;
  if v_status = 'cancelled' then
    raise exception 'Đơn hàng đã huỷ, không sửa được';
  end if;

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

  perform release_order_stock(p_order_id, v_code, 'Sửa đơn, hoàn kho');
  delete from order_items where order_id = p_order_id;

  v_customer_id := resolve_order_customer(payload);

  v_tax := case when (payload->>'applyTax')::boolean then round(v_subtotal * 0.08, 2) else 0 end;
  v_total := greatest(0,
    v_subtotal - (payload->>'discountAmount')::numeric
    + (payload->>'shippingFee')::numeric
    + (payload->>'surcharge')::numeric
    + v_tax);

  update orders set
    customer_id = v_customer_id,
    status = coalesce(nullif(payload->>'status', ''), status),
    total_amount = v_total,
    subtotal = v_subtotal,
    discount_amount = (payload->>'discountAmount')::numeric,
    shipping_fee = (payload->>'shippingFee')::numeric,
    surcharge = (payload->>'surcharge')::numeric,
    tax_amount = v_tax,
    free_shipping = (payload->>'freeShipping')::boolean,
    charge_return_fee_only = (payload->>'chargeReturnFeeOnly')::boolean,
    cash_received = (payload->>'cashReceived')::numeric,
    bank_transfer_amount = (payload->>'bankTransferAmount')::numeric,
    note_invoice = nullif(payload->>'noteInvoice', ''),
    note_internal = nullif(payload->>'noteInternal', ''),
    note_print = nullif(payload->>'notePrint', ''),
    assigned_staff_id = nullif(payload->>'assignedStaffId', '')::uuid,
    care_staff_id = nullif(payload->>'careStaffId', '')::uuid,
    tags = coalesce((select array_agg(elem) from jsonb_array_elements_text(coalesce(payload->'tags', '[]'::jsonb)) elem), '{}'),
    recipient_name = nullif(payload->>'recipientName', ''),
    recipient_phone = nullif(payload->>'recipientPhone', ''),
    recipient_address = nullif(payload->>'recipientAddress', ''),
    expected_delivery_at = nullif(payload->>'expectedDeliveryAt', '')::date,
    shipping_unit = nullif(payload->>'shippingUnit', ''),
    tracking_code = nullif(payload->>'trackingCode', ''),
    carrier_fee = nullif((payload->>'carrierFee')::numeric, 0)
  where id = p_order_id;

  perform allocate_order_stock(p_order_id, v_code, payload->'lines', 'Xuất bán lại, sửa đơn');
end;
$$;

grant execute on function resolve_order_customer(jsonb) to authenticated;
