-- 0007 created material_attributes/material_variants but forgot to enable
-- RLS + the authenticated_all policy every other table gets — inserts were
-- failing with "new row violates row-level security policy".

do $$
declare t text;
begin
  foreach t in array array['material_attributes', 'material_variants'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy authenticated_all on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;
