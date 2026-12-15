-- Feedback KOPOS lần 2: đơn vị vận chuyển do khách tự cấu hình + ghi chú theo dòng sản phẩm.
-- shipping_units: danh sách tên ĐVVC (orders.shipping_unit lưu thẳng tên).
alter table app_settings add column if not exists shipping_units text[] not null default '{"Tự giao","GHN","SPX"}';

-- Ghi chú từng dòng hàng (xay thô, rang đậm...): [{"product_id": "...", "note": "..."}].
alter table orders add column if not exists line_notes jsonb not null default '[]';

-- Phòng DB thiếu cột từ 0002 (track_order bên dưới cũng đọc các cột này).
alter table orders add column if not exists shipping_unit text, add column if not exists tracking_code text, add column if not exists expected_delivery_at date;

-- Giá trị cũ (slug) -> tên hiển thị mới.
update orders set shipping_unit = case shipping_unit
  when 'ghn' then 'GHN' when 'ghtk' then 'GHTK' when 'self' then 'Tự giao' when 'viettelpost' then 'Viettel Post'
  else shipping_unit end
where shipping_unit in ('ghn', 'ghtk', 'self', 'viettelpost');

-- Link theo dõi đơn cho khách: token ngẫu nhiên không đoán được; trang công khai
-- /theo-doi/[token] chỉ gọi hàm này (anon không đọc được bảng orders), và hàm chỉ
-- trả vài trường không nhạy cảm (không SĐT, không địa chỉ, không giá vốn).
alter table orders add column if not exists track_token uuid not null default gen_random_uuid();
create unique index if not exists orders_track_token_key on orders (track_token);

create or replace function track_order(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'code', o.code,
    'status', o.status,
    'created_at', o.created_at,
    'expected_delivery_at', o.expected_delivery_at,
    'shipping_unit', o.shipping_unit,
    'tracking_code', o.tracking_code,
    'total_amount', o.total_amount,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('name', n, 'quantity', q))
      from (
        select p.name as n, sum(oi.quantity) as q
        from order_items oi
        join product_lots pl on pl.id = oi.product_lot_id
        join products p on p.id = pl.product_id
        where oi.order_id = o.id
        group by p.name
      ) t
    ), '[]'::jsonb)
  )
  from orders o where o.track_token = p_token;
$$;

revoke all on function track_order(uuid) from public;
grant execute on function track_order(uuid) to anon, authenticated;
