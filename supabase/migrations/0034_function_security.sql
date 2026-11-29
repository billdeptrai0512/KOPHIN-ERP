-- Sửa cảnh báo Supabase linter 0011 (function_search_path_mutable)
-- và 0028/0029 cho rls_auto_enable.
-- Duyệt pg_proc vì return_order và rls_auto_enable chỉ có trên database, không có trong repo.
do $$
declare f regprocedure;
begin
  for f in
    select oid::regprocedure from pg_proc
    where pronamespace = 'public'::regnamespace and proname = any (array[
      'set_updated_at', 'create_sales_order', 'cancel_order', 'return_order',
      'allocate_order_stock', 'release_order_stock', 'update_sales_order',
      'resolve_order_customer', 'next_doc_code'
    ])
  loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', f);
  end loop;

  -- Hàm của event trigger: trigger vẫn chạy, chỉ chặn gọi qua /rest/v1/rpc.
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
