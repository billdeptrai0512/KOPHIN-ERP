-- Ảnh sản phẩm / NPL tải từ máy lên (components/dashboard/ImageField).
-- Bucket đọc công khai (ảnh nằm trên hoá đơn, link theo dõi); chỉ người đã đăng nhập mới tải lên.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "product_images_upload" on storage.objects;
create policy "product_images_upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images');
