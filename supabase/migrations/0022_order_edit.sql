-- Sửa đơn hàng: mở lại modal bán hàng với dữ liệu đơn cũ và cho sửa cả dòng
-- sản phẩm. Trước đó đơn chỉ tạo được một lần rồi chỉ còn huỷ — muốn đổi 1
-- dòng hàng thì phải huỷ đơn và tạo lại (mất mã đơn, mất lịch sử).
--
-- Phần cấp phát/hoàn kho vốn nằm inline trong create_sales_order và
-- cancel_order (0006); tách ra thành 2 hàm dùng chung để sửa đơn phân bổ
-- tồn kho *đúng y hệt* lúc tạo đơn, thay vì có bản sao thứ ba dễ lệch.

-- FIFO: khoá các lô còn hàng, ghi order_items, trừ product_lots, ghi sổ kho.
create or replace function allocate_order_stock(
  p_order_id uuid, p_code text, p_lines jsonb, p_label text
)
returns void
language plpgsql
as $$
declare
  v_line jsonb;
  v_required numeric(12,3);
  v_take numeric(12,3);
  v_lot record;
  v_product record;
  v_last_lot_id uuid;
begin
  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    v_required := (v_line->>'quantity')::numeric;
    v_last_lot_id := null;

    for v_lot in
      select pl.id, pl.quantity_remaining
      from product_lots pl
      where pl.product_id = (v_line->>'product_id')::uuid
        and pl.quantity_remaining > 0
      order by pl.produced_at asc, pl.created_at asc
      for update
    loop
      exit when v_required <= 0;
      v_take := least(v_required, v_lot.quantity_remaining);

      insert into order_items (order_id, product_lot_id, quantity, unit_price)
      values (p_order_id, v_lot.id, v_take, (v_line->>'unit_price')::numeric);

      update product_lots set quantity_remaining = quantity_remaining - v_take
        where product_lots.id = v_lot.id;

      insert into warehouse_transactions (direction, product_lot_id, quantity, transaction_type, ref_table, ref_id, note)
      values ('out', v_lot.id, v_take, 'sell', 'orders', p_order_id, p_label || ' ' || p_code);

      v_required := v_required - v_take;
      v_last_lot_id := v_lot.id;
    end loop;

    if v_required > 0.0001 then
      select p.allow_negative_stock into v_product
      from products p where p.id = (v_line->>'product_id')::uuid;

      if not found then
        raise exception 'Sản phẩm "%" không tồn tại', v_line->>'product_name';
      end if;

      if not v_product.allow_negative_stock then
        raise exception 'Không đủ tồn kho cho "%" (thiếu %)', v_line->>'product_name', round(v_required, 3);
      end if;

      -- allow_negative_stock: gắn phần thiếu vào lô mới nhất để vẫn truy vết
      -- được; sản phẩm chưa có lô nào thì vẫn báo lỗi dù bật cờ.
      if v_last_lot_id is null then
        select pl.id into v_last_lot_id
        from product_lots pl
        where pl.product_id = (v_line->>'product_id')::uuid
        order by pl.produced_at desc, pl.created_at desc
        limit 1;
      end if;

      if v_last_lot_id is null then
        raise exception 'Không đủ tồn kho cho "%": sản phẩm chưa có lô nào', v_line->>'product_name';
      end if;

      insert into order_items (order_id, product_lot_id, quantity, unit_price)
      values (p_order_id, v_last_lot_id, v_required, (v_line->>'unit_price')::numeric);

      update product_lots set quantity_remaining = quantity_remaining - v_required
        where product_lots.id = v_last_lot_id;

      insert into warehouse_transactions (direction, product_lot_id, quantity, transaction_type, ref_table, ref_id, note)
      values ('out', v_last_lot_id, v_required, 'sell', 'orders', p_order_id, p_label || ' ' || p_code || ' (âm kho)');
    end if;
  end loop;
end;
$$;

-- Trả lại tồn kho của mọi dòng đơn đang có (không xoá order_items — bên gọi
-- quyết định giữ hay xoá: huỷ đơn thì giữ để tra cứu, sửa đơn thì xoá).
create or replace function release_order_stock(p_order_id uuid, p_code text, p_label text)
returns void
language plpgsql
as $$
declare v_item record;
begin
  for v_item in select product_lot_id, quantity from order_items where order_id = p_order_id
  loop
    update product_lots set quantity_remaining = quantity_remaining + v_item.quantity
      where id = v_item.product_lot_id;

    insert into warehouse_transactions (direction, product_lot_id, quantity, transaction_type, ref_table, ref_id, note)
    values ('in', v_item.product_lot_id, v_item.quantity, 'adjust', 'orders', p_order_id, p_label || ' ' || p_code);
  end loop;
end;
$$;

-- create_sales_order / cancel_order: giữ nguyên hành vi, chỉ gọi 2 hàm trên
-- thay cho vòng lặp inline cũ.
create or replace function create_sales_order(payload jsonb)
returns table (id uuid, code text)
language plpgsql
as $$
declare
  v_customer_id uuid;
  v_phone text;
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

  v_phone := nullif(trim(payload->>'customerPhone'), '');
  if v_phone is not null then
    select c.id into v_customer_id from customers c where c.phone = v_phone;
  end if;

  if v_customer_id is not null then
    update customers
      set name = trim(payload->>'customerName'),
          email = coalesce(nullif(trim(payload->>'customerEmail'), ''), email)
      where customers.id = v_customer_id;
  else
    insert into customers (name, phone, email)
    values (trim(payload->>'customerName'), v_phone, nullif(trim(payload->>'customerEmail'), ''))
    returning customers.id into v_customer_id;
  end if;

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

create or replace function cancel_order(p_order_id uuid)
returns void
language plpgsql
as $$
declare
  v_status text;
  v_code text;
begin
  select status, code into v_status, v_code from orders where id = p_order_id for update;
  if not found then
    raise exception 'Không tìm thấy đơn hàng';
  end if;
  if v_status = 'cancelled' then
    raise exception 'Đơn hàng đã được huỷ trước đó';
  end if;

  perform release_order_stock(p_order_id, v_code, 'Huỷ đơn');

  update orders set status = 'cancelled' where id = p_order_id;
end;
$$;

-- Sửa đơn: hoàn lại toàn bộ tồn đã trừ rồi phân bổ lại từ đầu theo dòng mới.
-- Đơn giản và đúng hơn việc tính chênh lệch từng dòng (dòng cũ có thể trải
-- nhiều lô, giá có thể đổi), và vì nằm trong 1 transaction nên nếu dòng mới
-- thiếu hàng thì rollback về đúng trạng thái trước khi sửa.
create or replace function update_sales_order(p_order_id uuid, payload jsonb)
returns void
language plpgsql
as $$
declare
  v_status text;
  v_code text;
  v_customer_id uuid;
  v_phone text;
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

  v_phone := nullif(trim(payload->>'customerPhone'), '');
  if v_phone is not null then
    select c.id into v_customer_id from customers c where c.phone = v_phone;
  end if;

  if v_customer_id is not null then
    update customers
      set name = trim(payload->>'customerName'),
          email = coalesce(nullif(trim(payload->>'customerEmail'), ''), email)
      where customers.id = v_customer_id;
  else
    insert into customers (name, phone, email)
    values (trim(payload->>'customerName'), v_phone, nullif(trim(payload->>'customerEmail'), ''))
    returning customers.id into v_customer_id;
  end if;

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

grant execute on function allocate_order_stock(uuid, text, jsonb, text) to authenticated;
grant execute on function release_order_stock(uuid, text, text) to authenticated;
grant execute on function update_sales_order(uuid, jsonb) to authenticated;
