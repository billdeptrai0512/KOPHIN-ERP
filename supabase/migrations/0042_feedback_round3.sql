-- Feedback lần 3. Chạy SAU 0041 (dùng bảng order_code_counter).

-- Thuế GTGT do khách cấu hình (Cấu hình > Thuế GTGT).
alter table app_settings
  add column if not exists vat_rate numeric(5,2) not null default 8,
  add column if not exists vat_on_shipping boolean not null default false;

-- Mã đơn bỏ dấu gạch: DH-20 -> DH20.
create or replace function next_order_code() returns text
language sql security definer set search_path = public, pg_temp as $$
  update order_code_counter set last = last + 1 where id returning 'DH' || last;
$$;
update orders set code = regexp_replace(code, '^DH-(\d+)$', 'DH\1') where code ~ '^DH-\d+$';

-- Link theo dõi: đủ thông tin cho khách (người nhận, SĐT, địa chỉ, ghi chú, tiền, mã thanh toán).
-- Vẫn chỉ đọc được bằng token ngẫu nhiên; không trả giá vốn hay ghi chú nội bộ.
create or replace function track_order(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'code', o.code,
    'status', o.status,
    'created_at', o.created_at,
    'expected_delivery_at', o.expected_delivery_at,
    'shipping_unit', o.shipping_unit,
    'tracking_code', o.tracking_code,
    'recipient_name', coalesce(nullif(o.recipient_name, ''), c.name),
    'recipient_phone', coalesce(nullif(o.recipient_phone, ''), c.phone),
    'recipient_address', o.recipient_address,
    'note', o.note_invoice,
    'subtotal', o.subtotal,
    'discount_amount', o.discount_amount,
    'shipping_fee', o.shipping_fee + o.surcharge,
    'tax_amount', o.tax_amount,
    'total_amount', o.total_amount,
    'paid_amount', o.cash_received + o.bank_transfer_amount,
    'vat_rate', s.vat_rate,
    'bank_bin', s.bank_bin,
    'bank_account', s.bank_account,
    'bank_account_name', s.bank_account_name,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('name', n, 'quantity', q, 'price', pr))
      from (
        select p.name as n, sum(oi.quantity) as q, oi.unit_price as pr
        from order_items oi
        join product_lots pl on pl.id = oi.product_lot_id
        join products p on p.id = pl.product_id
        where oi.order_id = o.id
        group by p.name, oi.unit_price
      ) t
    ), '[]'::jsonb)
  )
  from orders o
  left join customers c on c.id = o.customer_id
  left join app_settings s on s.id = 1
  where o.track_token = p_token;
$$;

-- Hai hàm lưu đơn nhận số thuế do form tính (taxAmount) thay vì 8% cứng.
-- Sửa đúng một biểu thức trong hàm đang chạy, khỏi chép lại cả hàm (như 0041).
do $do$
declare
  fn regprocedure;
  f text;
  old_expr constant text := 'round(v_subtotal * 0.08, 2)';
begin
  foreach fn in array array['public.create_sales_order(jsonb)'::regprocedure, 'public.update_sales_order(uuid,jsonb)'::regprocedure] loop
    f := pg_get_functiondef(fn);
    if position('taxAmount' in f) > 0 then continue; end if; -- đã chạy rồi
    if position(old_expr in f) = 0 then
      raise exception '% không còn biểu thức thuế như 0031, chưa đổi được', fn;
    end if;
    execute replace(f, old_expr, $s$round(coalesce((payload->>'taxAmount')::numeric, v_subtotal * 0.08), 2)$s$);
  end loop;
end
$do$;
