-- Tạo đơn được khi chưa có khách, bổ sung sau bằng cách sửa đơn.
alter table orders alter column customer_id drop not null;

-- Như 0024, thêm: không chọn khách, không tên, không SĐT thì trả null (khỏi tạo khách rỗng).
create or replace function resolve_order_customer(payload jsonb)
returns uuid
language plpgsql
as $$
declare
  v_customer_id uuid;
  v_name text;
  v_phone text;
begin
  v_customer_id := nullif(payload->>'customerId', '')::uuid;
  v_name := nullif(trim(payload->>'customerName'), '');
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
      set name = coalesce(v_name, name),
          phone = coalesce(v_phone, phone),
          email = coalesce(nullif(trim(payload->>'customerEmail'), ''), email)
      where customers.id = v_customer_id;
  elsif v_name is not null or v_phone is not null then
    insert into customers (name, phone, email)
    values (coalesce(v_name, v_phone), v_phone, nullif(trim(payload->>'customerEmail'), ''))
    returning customers.id into v_customer_id;
  end if;

  return v_customer_id;
end;
$$;

-- Bỏ chốt "Chưa nhập tên khách hàng" trong hai hàm đang chạy, khỏi chép lại cả hàm.
do $do$
declare
  fn regprocedure;
begin
  foreach fn in array array['public.create_sales_order(jsonb)', 'public.update_sales_order(uuid,jsonb)']::regprocedure[]
  loop
    execute regexp_replace(
      pg_get_functiondef(fn),
      $re$if coalesce\(trim\(payload->>'customerName'\), ''\) = '' then\s+raise exception 'Chưa nhập tên khách hàng';\s+end if;$re$,
      '');
    -- Thân hàm trên DB khác mẫu thì báo lỗi, đừng im lặng bỏ qua.
    if position('Chưa nhập tên khách hàng' in pg_get_functiondef(fn)) > 0 then
      raise exception '% chưa bỏ được chốt tên khách', fn;
    end if;
  end loop;
end
$do$;

-- Gán khách cho đơn sau: phiếu thu đã ghi theo đơn cũng về khách đó, công nợ mới khớp.
create or replace function link_order_payments() returns trigger
language plpgsql as $$
begin
  update payments set customer_id = new.customer_id where order_id = new.id and customer_id is null;
  return new;
end;
$$;

drop trigger if exists orders_link_payments on orders;
create trigger orders_link_payments after update of customer_id on orders
  for each row when (old.customer_id is null and new.customer_id is not null)
  execute function link_order_payments();
