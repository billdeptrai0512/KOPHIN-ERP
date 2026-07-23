-- Move order creation/cancellation into atomic RPCs so sales <-> orders <-> products <-> warehouse
-- stay consistent under concurrency:
--   * create_sales_order: locks product_lots rows (FOR UPDATE) while FIFO-allocating, so two
--     concurrent orders can no longer both read the same stale quantity_remaining and oversell.
--     Also rejects quantity <= 0 (previously a negative/zero qty line silently vanished from
--     order_items while still shifting subtotal), honors products.allow_negative_stock instead
--     of ignoring it, generates the order code from a sequence (previously Date.now() % 1000,
--     collision-prone), and syncs the customer's name/email when matched by phone.
--   * cancel_order: the only place stock ever gets restored — 'cancelled' existed as a status
--     value with no code path that used it.

create sequence order_code_seq;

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
  v_required numeric(12,3);
  v_take numeric(12,3);
  v_lot record;
  v_product record;
  v_last_lot_id uuid;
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

  -- Find-or-sync customer by phone: if a phone matches an existing customer, keep that
  -- identity but update name/email to what was just typed instead of silently discarding it.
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

  for v_line in select * from jsonb_array_elements(payload->'lines')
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
      values (v_order_id, v_lot.id, v_take, (v_line->>'unit_price')::numeric);

      update product_lots set quantity_remaining = quantity_remaining - v_take where product_lots.id = v_lot.id;

      insert into warehouse_transactions (direction, product_lot_id, quantity, transaction_type, ref_table, ref_id, note)
      values ('out', v_lot.id, v_take, 'sell', 'orders', v_order_id, 'Xuất bán ' || v_code);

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

      -- allow_negative_stock: attach the deficit to the most recent lot so it stays
      -- traceable; if the product has never had a lot at all there is nothing to attach
      -- to, so it still fails even with the flag on.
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
      values (v_order_id, v_last_lot_id, v_required, (v_line->>'unit_price')::numeric);

      update product_lots set quantity_remaining = quantity_remaining - v_required where product_lots.id = v_last_lot_id;

      insert into warehouse_transactions (direction, product_lot_id, quantity, transaction_type, ref_table, ref_id, note)
      values ('out', v_last_lot_id, v_required, 'sell', 'orders', v_order_id, 'Xuất bán ' || v_code || ' (âm kho)');
    end if;
  end loop;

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
  v_item record;
begin
  select status, code into v_status, v_code from orders where id = p_order_id for update;
  if not found then
    raise exception 'Không tìm thấy đơn hàng';
  end if;
  if v_status = 'cancelled' then
    raise exception 'Đơn hàng đã được huỷ trước đó';
  end if;

  for v_item in select product_lot_id, quantity from order_items where order_id = p_order_id
  loop
    update product_lots set quantity_remaining = quantity_remaining + v_item.quantity
      where id = v_item.product_lot_id;

    insert into warehouse_transactions (direction, product_lot_id, quantity, transaction_type, ref_table, ref_id, note)
    values ('in', v_item.product_lot_id, v_item.quantity, 'adjust', 'orders', p_order_id, 'Huỷ đơn ' || v_code);
  end loop;

  update orders set status = 'cancelled' where id = p_order_id;
end;
$$;

grant execute on function create_sales_order(jsonb) to authenticated;
grant execute on function cancel_order(uuid) to authenticated;
