-- Chạy một danh sách lệnh ghi (insert/update/delete) trong MỘT giao dịch: lỗi ở lệnh nào thì
-- cả danh sách rollback. Dùng cho phiếu kho (nhập/xuất/kiểm, huỷ phiếu) vốn ghi nhiều bảng liền nhau.
--   {op:'insert', table, rows:[{...}]}   {op:'update', table, set:{...}, col, val}   {op:'delete', table, col, val}
-- SECURITY INVOKER: chạy dưới quyền người gọi nên RLS vẫn áp dụng. Chỉ các bảng trong danh sách trắng.
create or replace function apply_ops(ops jsonb) returns void
language plpgsql set search_path = public, pg_temp as $$
declare
  o jsonb;
  t text;
  cols text;
  allowed constant text[] := array[
    'product_receipts','product_receipt_lines','product_issues','product_issue_lines',
    'product_stocktakes','product_stocktake_lines','product_lots',
    'material_receipts','material_receipt_lines','material_issues','material_issue_lines',
    'material_stocktakes','material_stocktake_lines','material_lots','warehouse_transactions'
  ];
begin
  for o in select * from jsonb_array_elements(ops) loop
    t := o->>'table';
    if not (t = any (allowed)) then raise exception 'Bảng không được phép: %', t; end if;
    case o->>'op'
      when 'insert' then
        select string_agg(distinct format('%I', k), ',') into cols
          from jsonb_array_elements(o->'rows') r, jsonb_object_keys(r) k;
        execute format('insert into %I (%s) select %s from jsonb_populate_recordset(null::%I, $1)', t, cols, cols, t)
          using o->'rows';
      when 'update' then
        select string_agg(format('%I = r.%I', k, k), ', ') into cols from jsonb_object_keys(o->'set') k;
        execute format('update %I x set %s from jsonb_populate_record(null::%I, $1) r where x.%I::text = $2', t, cols, t, o->>'col')
          using o->'set', o->>'val';
      when 'delete' then
        execute format('delete from %I where %I::text = $1', t, o->>'col') using o->>'val';
      else raise exception 'Lệnh không hợp lệ: %', o->>'op';
    end case;
  end loop;
end $$;
revoke all on function apply_ops(jsonb) from public, anon;
grant execute on function apply_ops(jsonb) to authenticated;
