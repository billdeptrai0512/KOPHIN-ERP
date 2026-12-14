-- Kophin demo seed — master data + 1 full traceability chain
-- Re-runnable against a fresh db reset (uses code lookups, not hardcoded UUIDs)

insert into suppliers (name, phone, address) values
  ('Công ty TNHH Cà phê Đắk Lắk', '0262 111 222', 'Buôn Ma Thuột, Đắk Lắk'),
  ('Công ty TNHH Bao bì An Phát', '028 333 444', 'Q. Bình Tân, TP.HCM');

insert into customers (name, phone, address) values
  ('Quán cà phê Napoli', '0901 234 567', 'Q.1, TP.HCM'),
  ('Cửa hàng tạp hóa Minh Anh', '0912 345 678', 'Thủ Đức, TP.HCM'),
  ('Anh Tuấn (khách lẻ)', '0987 654 321', null);

insert into materials (code, name, unit) values
  ('NPL-ROB', 'Cà phê nhân Robusta', 'kg'),
  ('NPL-ARA', 'Cà phê nhân Arabica', 'kg'),
  ('NPL-BB1', 'Bao bì 1kg', 'cái');

insert into products (code, name, unit, sale_price) values
  ('SP-BLEND1', 'Cà phê rang xay Kophin Blend 1kg', 'kg', 250000);

insert into boms (product_id, material_id, qty_per_unit)
select p.id, m.id, v.qty from (values
  ('SP-BLEND1', 'NPL-ROB', 0.6),
  ('SP-BLEND1', 'NPL-ARA', 0.4),
  ('SP-BLEND1', 'NPL-BB1', 1.0)
) as v(pcode, mcode, qty)
join products p on p.code = v.pcode
join materials m on m.code = v.mcode;

-- ===== Demo chain: nhập 2 lô NPL =====
insert into material_lots (material_id, lot_code, supplier_id, quantity_received, quantity_remaining, unit_cost, received_at)
select m.id, v.lot_code, s.id, v.qty, v.remaining, v.cost, v.rdate::date
from (values
  ('NPL-ROB', 'NPL-ROB-250701-01', 'Công ty TNHH Cà phê Đắk Lắk', 100.0, 70.0, 85000, '2026-07-01'),
  ('NPL-ARA', 'NPL-ARA-250701-01', 'Công ty TNHH Cà phê Đắk Lắk', 50.0, 30.0, 145000, '2026-07-01'),
  ('NPL-BB1', 'NPL-BB1-250702-01', 'Công ty TNHH Bao bì An Phát', 500.0, 450.0, 2500, '2026-07-02')
) as v(mcode, lot_code, sname, qty, remaining, cost, rdate)
join materials m on m.code = v.mcode
join suppliers s on s.name = v.sname;

insert into warehouse_transactions (direction, material_lot_id, quantity, transaction_type, note)
select 'in', ml.id, ml.quantity_received, 'receive', 'Nhập kho NPL (seed)'
from material_lots ml;

-- ===== Lệnh sản xuất completed: 50kg Blend =====
insert into production_orders (code, product_id, planned_qty, actual_qty, status, completed_at)
select 'LSX-250705-01', p.id, 50, 50, 'completed', '2026-07-05T10:00:00+07'::timestamptz
from products p where p.code = 'SP-BLEND1';

insert into production_order_consumptions (production_order_id, material_lot_id, qty_consumed)
select po.id, ml.id, v.qty
from (values
  ('NPL-ROB-250701-01', 30.0),
  ('NPL-ARA-250701-01', 20.0),
  ('NPL-BB1-250702-01', 50.0)
) as v(lot_code, qty)
join material_lots ml on ml.lot_code = v.lot_code
cross join production_orders po
where po.code = 'LSX-250705-01';

insert into warehouse_transactions (direction, material_lot_id, quantity, transaction_type, ref_table, ref_id, note)
select 'out', poc.material_lot_id, poc.qty_consumed, 'consume', 'production_orders', po.id, 'Xuất NPL cho ' || po.code
from production_order_consumptions poc
join production_orders po on po.id = poc.production_order_id
where po.code = 'LSX-250705-01';

insert into product_lots (product_id, lot_code, production_order_id, quantity_produced, quantity_remaining, produced_at)
select po.product_id, 'TP-BLEND1-250705-01', po.id, 50, 30, '2026-07-05'
from production_orders po where po.code = 'LSX-250705-01';

insert into warehouse_transactions (direction, product_lot_id, quantity, transaction_type, ref_table, ref_id, note)
select 'in', pl.id, pl.quantity_produced, 'produce', 'production_orders', pl.production_order_id, 'Nhập kho thành phẩm ' || pl.lot_code
from product_lots pl where pl.lot_code = 'TP-BLEND1-250705-01';

-- ===== Đơn bán 20kg cho Napoli =====
insert into orders (code, customer_id, order_date, status, total_amount)
select 'DH-250710-01', c.id, '2026-07-10', 'confirmed', 20 * 250000
from customers c where c.name = 'Quán cà phê Napoli';

insert into order_items (order_id, product_lot_id, quantity, unit_price)
select o.id, pl.id, 20, 250000
from orders o, product_lots pl
where o.code = 'DH-250710-01' and pl.lot_code = 'TP-BLEND1-250705-01';

insert into warehouse_transactions (direction, product_lot_id, quantity, transaction_type, ref_table, ref_id, note)
select 'out', oi.product_lot_id, oi.quantity, 'sell', 'orders', o.id, 'Xuất bán ' || o.code
from order_items oi join orders o on o.id = oi.order_id
where o.code = 'DH-250710-01';

-- ===== Thu 1 phần (còn công nợ) =====
insert into payments (code, customer_id, order_id, direction, amount, method, paid_at, note)
select next_doc_code('PT', 'payments_code_seq'), o.customer_id, o.id, 'thu', 3000000, 'bank_transfer', '2026-07-12', 'Thanh toán đợt 1'
from orders o where o.code = 'DH-250710-01';
