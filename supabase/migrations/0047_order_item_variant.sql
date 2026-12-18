-- Đơn hàng ghi được mẫu mã khách chọn, và trừ kho đúng mẫu.
alter table order_items add column if not exists product_variant_id uuid references product_variants(id) on delete set null;

-- Như 0040, thêm: dòng có variant_id thì chỉ lấy lô của mẫu đó, hết mới lấy lô chưa gắn mẫu
-- (lô nhập tay) — không bao giờ lấy lô của mẫu khác.
create or replace function allocate_order_stock(
  p_order_id uuid, p_code text, p_lines jsonb, p_label text
)
returns void
language plpgsql
set search_path = public, extensions, pg_temp  -- giữ như 0034
as $$
declare
  v_line jsonb;
  v_variant uuid;
  v_required numeric(12,3);
  v_take numeric(12,3);
  v_lot record;
  v_product record;
  v_last_lot_id uuid;
begin
  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    v_required := (v_line->>'quantity')::numeric;
    v_variant := nullif(v_line->>'variant_id', '')::uuid;
    v_last_lot_id := null;

    for v_lot in
      select pl.id, pl.quantity_remaining
      from product_lots pl
      where pl.product_id = (v_line->>'product_id')::uuid
        and (v_variant is null or pl.product_variant_id is null or pl.product_variant_id = v_variant)
        and pl.quantity_remaining > 0
      order by (pl.product_variant_id is not distinct from v_variant) desc, pl.produced_at asc, pl.created_at asc
      for update
    loop
      exit when v_required <= 0;
      v_take := least(v_required, v_lot.quantity_remaining);

      insert into order_items (order_id, product_lot_id, product_variant_id, quantity, unit_price)
      values (p_order_id, v_lot.id, v_variant, v_take, (v_line->>'unit_price')::numeric);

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

      -- allow_negative_stock: gắn phần thiếu vào lô mới nhất để vẫn truy vết được.
      if v_last_lot_id is null then
        select pl.id into v_last_lot_id
        from product_lots pl
        where pl.product_id = (v_line->>'product_id')::uuid
          and (v_variant is null or pl.product_variant_id is null or pl.product_variant_id = v_variant)
        order by pl.produced_at desc, pl.created_at desc
        limit 1;
      end if;

      -- Chưa có lô nào dùng được: lô rỗng để trừ âm vào, khỏi chặn bán.
      if v_last_lot_id is null then
        insert into product_lots (product_id, lot_code, quantity_produced, quantity_remaining)
        values ((v_line->>'product_id')::uuid, 'AM-' || (v_line->>'product_id'), 0, 0)
        on conflict (lot_code) do update set lot_code = excluded.lot_code
        returning product_lots.id into v_last_lot_id;
      end if;

      insert into order_items (order_id, product_lot_id, product_variant_id, quantity, unit_price)
      values (p_order_id, v_last_lot_id, v_variant, v_required, (v_line->>'unit_price')::numeric);

      update product_lots set quantity_remaining = quantity_remaining - v_required
        where product_lots.id = v_last_lot_id;

      insert into warehouse_transactions (direction, product_lot_id, quantity, transaction_type, ref_table, ref_id, note)
      values ('out', v_last_lot_id, v_required, 'sell', 'orders', p_order_id, p_label || ' ' || p_code || ' (âm kho)');
    end if;
  end loop;
end;
$$;
