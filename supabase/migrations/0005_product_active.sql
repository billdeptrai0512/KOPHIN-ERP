-- Product list "bật/tắt" toggle (Sản phẩm list page, Pancake-style).
alter table products add column is_active boolean not null default true;
