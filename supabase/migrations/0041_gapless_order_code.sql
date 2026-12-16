-- Mã đơn liên tục. Sequence không hoàn số khi giao dịch rollback (lưu đơn lỗi là mất một
-- số), nên đổi sang bộ đếm trong bảng: đơn lỗi thì số cũng được trả lại.
-- Khoá dòng bộ đếm đến khi commit, nên hai đơn tạo cùng lúc xếp hàng chờ nhau.
create table if not exists order_code_counter (
  id boolean primary key default true check (id),
  last bigint not null
);
alter table order_code_counter enable row level security; -- không policy: chỉ hàm dưới đụng được

-- Nối tiếp số DH-<n> lớn nhất đang có (bỏ qua mã kiểu cũ DH-YYMMDD-NNNN).
insert into order_code_counter (last)
select coalesce(max(substring(code from '^DH-(\d+)$')::bigint), 0) from orders
on conflict (id) do nothing;

create or replace function next_order_code() returns text
language sql security definer set search_path = public, pg_temp as $$
  update order_code_counter set last = last + 1 where id returning 'DH-' || last;
$$;
revoke all on function next_order_code() from public, anon;
grant execute on function next_order_code() to authenticated;

-- Sửa đúng một dòng trong create_sales_order đang chạy, khỏi chép lại cả hàm.
do $do$
declare
  f text := pg_get_functiondef('public.create_sales_order(jsonb)'::regprocedure);
  old_line constant text := $s$'DH-' || nextval('order_code_seq')::text$s$;
begin
  if position('next_order_code()' in f) > 0 then
    return; -- đã chạy rồi
  end if;
  if position(old_line in f) = 0 then
    raise exception 'create_sales_order không còn dòng sinh mã như 0031, chưa đổi được';
  end if;
  execute replace(f, old_line, 'next_order_code()');
end
$do$;
