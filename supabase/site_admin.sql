-- Execute UMA vez no Supabase (SQL Editor). Não apaga nem altera dados existentes.
begin;
create table if not exists public.ppe_site (
  slug text primary key,
  content jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.ppe_site enable row level security;
grant select on public.ppe_site to anon, authenticated;
grant insert, update, delete on public.ppe_site to authenticated;
drop policy if exists ppe_site_read on public.ppe_site;
create policy ppe_site_read on public.ppe_site for select to anon, authenticated using (true);
drop policy if exists ppe_site_admin on public.ppe_site;
create policy ppe_site_admin on public.ppe_site for all to authenticated
  using ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com');

grant select, insert, update on public.ppe_weeks, public.ppe_settings to authenticated;
grant select, insert, update, delete on public.ppe_events, public.ppe_form_links to authenticated;
grant select on public.ppe_interests to authenticated;

do $$
declare t text;
begin
  foreach t in array array['ppe_weeks','ppe_events','ppe_settings','ppe_form_links'] loop
    execute format('drop policy if exists ppe_admin_all on public.%I', t);
    execute format('create policy ppe_admin_all on public.%I for all to authenticated using ((auth.jwt() ->> ''email'') = ''pesquisaparaelasoficial+admin@gmail.com'') with check ((auth.jwt() ->> ''email'') = ''pesquisaparaelasoficial+admin@gmail.com'')', t);
  end loop;
end $$;
drop policy if exists ppe_admin_read on public.ppe_interests;
create policy ppe_admin_read on public.ppe_interests for select to authenticated
  using ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com');

-- Fotos enviadas pelo admin (públicas para aparecerem no site)
insert into storage.buckets (id, name, public) values ('site', 'site', true) on conflict (id) do nothing;
drop policy if exists ppe_site_photos on storage.objects;
create policy ppe_site_photos on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and (auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com');
commit;
