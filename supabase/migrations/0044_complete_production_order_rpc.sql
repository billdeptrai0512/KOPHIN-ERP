-- Hoàn thành lệnh sản xuất trong một giao dịch: trừ NPL theo FIFO, ghi sổ kho, tạo lô thành phẩm,
-- đóng lệnh. Lỗi ở bước nào thì cả giao dịch rollback — không còn cảnh NPL bị trừ mà lệnh vẫn "Mới".
-- SECURITY INVOKER (mặc định): chạy dưới quyền người gọi nên RLS vẫn áp dụng như các lệnh ghi thường.
create or replace function complete_production_order(p_order_id uuid, p_actual_qty numeric, p_lot_code text)
returns void
language plpgsql set search_path = public, pg_temp as $$
declare
  po production_orders%rowtype;
  b record;
  l record;
  need numeric;
  take numeric;
  pl_id uuid;
begin
  if p_actual_qty is null or p_actual_qty <= 0 then raise exception 'Số lượng không hợp lệ'; end if;
  if coalesce(trim(p_lot_code), '') = '' then raise exception 'Chưa nhập mã lô thành phẩm'; end if;

  select * into po from production_orders where id = p_order_id for update; -- khoá: hai người bấm cùng lúc xếp hàng
  if not found then raise exception 'Không tìm thấy lệnh sản xuất'; end if;
  if po.status = 'completed' then raise exception 'Lệnh đã hoàn thành'; end if;
  if po.status = 'cancelled' then raise exception 'Lệnh đã huỷ'; end if;
  if exists (select 1 from product_lots where lot_code = p_lot_code) then
    raise exception 'Mã lô "%" đã tồn tại — đổi sang mã khác', p_lot_code;
  end if;
  if not exists (select 1 from boms where product_id = po.product_id) then
    raise exception 'Sản phẩm chưa có định mức';
  end if;

  for b in
    select bo.material_id, bo.qty_per_unit, m.name from boms bo join materials m on m.id = bo.material_id
    where bo.product_id = po.product_id
  loop
    need := p_actual_qty * b.qty_per_unit;
    -- FIFO: chỉ trừ từ lô còn dương (lô âm do kiểm kho không được dùng để bù)
    for l in
      select id, quantity_remaining from material_lots
      where material_id = b.material_id and quantity_remaining > 0
      order by received_at, created_at
      for update
    loop
      exit when need <= 0;
      take := least(need, l.quantity_remaining);
      insert into production_order_consumptions (production_order_id, material_lot_id, qty_consumed)
        values (p_order_id, l.id, take);
      update material_lots set quantity_remaining = quantity_remaining - take where id = l.id;
      insert into warehouse_transactions (direction, material_lot_id, quantity, transaction_type, ref_table, ref_id, note)
        values ('out', l.id, take, 'consume', 'production_orders', p_order_id, 'Xuất NPL cho sản xuất');
      need := need - take;
    end loop;
    if need > 0.0001 then
      raise exception 'Không đủ tồn kho NPL "%" (thiếu %)', b.name, round(need, 3);
    end if;
  end loop;

  insert into product_lots (product_id, product_variant_id, lot_code, production_order_id, quantity_produced, quantity_remaining)
    values (po.product_id, po.product_variant_id, p_lot_code, p_order_id, p_actual_qty, p_actual_qty)
    returning id into pl_id;
  insert into warehouse_transactions (direction, product_lot_id, quantity, transaction_type, ref_table, ref_id, note)
    values ('in', pl_id, p_actual_qty, 'produce', 'production_orders', p_order_id, 'Nhập kho thành phẩm ' || p_lot_code);

  update production_orders set status = 'completed', actual_qty = p_actual_qty, completed_at = now() where id = p_order_id;
end $$;
revoke all on function complete_production_order(uuid, numeric, text) from public, anon;
grant execute on function complete_production_order(uuid, numeric, text) to authenticated;
