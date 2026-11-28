-- Publicação explícita dos formulários, acesso direto aos painéis e atualização do Café.
-- Migração aditiva: preserva tabelas e registros existentes.
begin;

alter table public.ppe_form_links
  add column published boolean not null default false;

update public.ppe_form_links
set published = release_date <= (now() at time zone 'America/Fortaleza')::date;

alter table public.ppe_form_links
  alter column release_date drop not null;

drop policy if exists ppe_forms_released on public.ppe_form_links;
create policy ppe_forms_released
  on public.ppe_form_links
  for select
  to anon, authenticated
  using (published = true);

insert into public.ppe_form_links (number, audience, release_date, url, published)
values (1, 'mentorada', null, 'https://forms.gle/U12xVoMArN36rUGD9', true)
on conflict (number, audience)
do update set
  release_date = excluded.release_date,
  url = excluded.url,
  published = true;

update public.ppe_events
set content = jsonb_set(content, '{time}', to_jsonb('19h (Brasília)'::text), true),
    updated_at = now()
where event_date = date '2026-11-29'
  and content->>'title' = 'Café com o Pesquisa'
  and content->>'time' like '16h%';

commit;
