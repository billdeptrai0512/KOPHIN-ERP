-- 0004 created product_units/product_variants but forgot to enable RLS + the
-- authenticated_all policy every other table gets — same miss 0011 fixed for
-- material_attributes/material_variants. Inserts were failing with "new row
-- violates row-level security policy for table product_variants" (found
-- testing /san-pham's "Thêm thuộc tính" flow, which is the first place a
-- product with variants actually got created).

do $$
declare t text;
begin
  foreach t in array array['product_units', 'product_variants'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy authenticated_all on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;
