-- Danh mục thẻ đơn hàng do khách tự tạo (tên + màu). orders.tags (0002) vẫn
-- là text[] lưu tên thẻ; bảng này chỉ là danh sách để chọn trong dropdown.
create table if not exists order_tags (
  name text primary key check (length(trim(name)) > 0),
  color text not null default '#64748b',
  created_at timestamptz not null default now()
);

alter table order_tags enable row level security;
drop policy if exists authenticated_all on order_tags;
create policy authenticated_all on order_tags for all to authenticated using (true) with check (true);

-- Xoá thẻ khỏi danh mục thì gỡ luôn khỏi mọi đơn đang gắn.
create or replace function order_tags_cleanup() returns trigger
language plpgsql security invoker as $$
begin
  update orders set tags = array_remove(tags, old.name) where old.name = any(tags);
  return old;
end $$;

drop trigger if exists order_tags_cleanup on order_tags;
create trigger order_tags_cleanup after delete on order_tags
  for each row execute function order_tags_cleanup();
