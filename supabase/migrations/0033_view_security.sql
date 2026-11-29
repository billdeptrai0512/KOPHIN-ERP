-- Sửa cảnh báo Supabase linter 0002 (auth_users_exposed) và 0010 (security_definer_view).

-- View chạy theo quyền người gọi, nên RLS của bảng gốc được áp dụng.
alter view v_customer_debt set (security_invoker = true);
alter view v_product_lot_upstream set (security_invoker = true);
alter view v_product_lot_downstream set (security_invoker = true);

-- authenticated không đọc được auth.users, nên v_staff lấy qua hàm security definer
-- chỉ trả id + email.
create function list_staff()
returns table (id uuid, email text)
language sql stable security definer set search_path = ''
as $$ select u.id, u.email::text from auth.users u $$;

revoke execute on function list_staff() from public, anon;
grant execute on function list_staff() to authenticated;

drop view v_staff;
create view v_staff with (security_invoker = true) as
  select id, email from list_staff() order by email;

-- Supabase mặc định cấp quyền cho anon trên view trong public; app chỉ đọc sau khi đăng nhập.
revoke all on v_staff, v_customer_debt, v_product_lot_upstream, v_product_lot_downstream from anon;
grant select on v_staff to authenticated;
