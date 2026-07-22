-- Order builder: workflow statuses, order-value/payment/notes/receiving/shipping fields,
-- staff view, customer email.

alter table orders drop constraint orders_status_check;
alter table orders add constraint orders_status_check check (
  status in ('pending','priority','confirmed','packing','awaiting_shipment','shipped','cancelled')
);
alter table orders alter column status set default 'confirmed';

alter table orders
  add column subtotal numeric(14,2) not null default 0,
  add column discount_amount numeric(14,2) not null default 0,
  add column shipping_fee numeric(14,2) not null default 0,
  add column surcharge numeric(14,2) not null default 0,
  add column tax_amount numeric(14,2) not null default 0,
  add column free_shipping boolean not null default false,
  add column charge_return_fee_only boolean not null default false,
  add column cash_received numeric(14,2) not null default 0,
  add column bank_transfer_amount numeric(14,2) not null default 0,
  add column note_invoice text,
  add column note_internal text,
  add column note_print text,
  add column recipient_name text,
  add column recipient_phone text,
  add column recipient_address text,
  add column expected_delivery_at date,
  add column shipping_unit text,
  add column tracking_code text,
  add column carrier_fee numeric(12,2),
  add column assigned_staff_id uuid references auth.users(id),
  add column care_staff_id uuid references auth.users(id),
  add column tags text[] not null default '{}';

alter table customers add column email text;

create view v_staff as select id, email from auth.users order by email;
grant select on v_staff to authenticated;

-- Orders now legitimately sit in 6 non-cancelled statuses; all represent a real sale.
create or replace view v_customer_debt as
select c.id as customer_id, c.name, c.phone,
  coalesce(sum(o.total_amount) filter (where o.status <> 'cancelled'), 0) as total_ordered,
  coalesce((select sum(p.amount) from payments p where p.customer_id = c.id and p.direction = 'thu'), 0) as total_paid,
  coalesce(sum(o.total_amount) filter (where o.status <> 'cancelled'), 0)
    - coalesce((select sum(p.amount) from payments p where p.customer_id = c.id and p.direction = 'thu'), 0) as debt_balance
from customers c
left join orders o on o.customer_id = c.id
group by c.id, c.name, c.phone;
