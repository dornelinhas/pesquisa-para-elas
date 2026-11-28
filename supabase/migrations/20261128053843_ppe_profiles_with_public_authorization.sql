begin;

create table if not exists public.ppe_profiles (
  id uuid primary key default gen_random_uuid(),
  audience text not null check (audience in ('equipe','mentora','mentorada')),
  name text not null check (length(btrim(name)) between 2 and 120),
  role text,
  area text,
  areas text[] not null default '{}',
  bio text,
  photo_url text,
  photo_alt text,
  public_authorized boolean not null default false,
  visible boolean not null default false,
  sort_order integer not null default 0,
  legacy_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (photo_url is null or photo_url ~ '^https://'),
  check (photo_alt is null or length(photo_alt) <= 240)
);

alter table public.ppe_profiles enable row level security;
revoke all on public.ppe_profiles from anon, authenticated;
grant select on public.ppe_profiles to anon, authenticated;
grant insert, update, delete on public.ppe_profiles to authenticated;

drop policy if exists ppe_profiles_public_read on public.ppe_profiles;
create policy ppe_profiles_public_read
  on public.ppe_profiles for select to anon, authenticated
  using (public_authorized is true and visible is true);

drop policy if exists ppe_profiles_admin_all on public.ppe_profiles;
create policy ppe_profiles_admin_all
  on public.ppe_profiles for all to authenticated
  using ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com');

insert into public.ppe_profiles
  (audience, name, area, areas, bio, public_authorized, visible, sort_order, legacy_key)
select
  'mentora',
  btrim(p->>'name'),
  nullif(btrim(p->>'area'), ''),
  case
    when jsonb_typeof(p->'areas') = 'array'
      then array(select jsonb_array_elements_text(p->'areas'))
    else '{}'::text[]
  end,
  nullif(p->>'bio', ''),
  false,
  false,
  ord::integer,
  'legacy-mentor-' || lpad(ord::text, 2, '0')
from public.ppe_settings s
cross join lateral jsonb_array_elements(s.content->'mentors') with ordinality as x(p, ord)
where s.id = 'program'
  and jsonb_typeof(s.content->'mentors') = 'array'
  and nullif(btrim(p->>'name'), '') is not null
  and length(btrim(p->>'name')) <= 120
on conflict (legacy_key) do nothing;

-- A cópia protegida passa a ser a fonte editável; removemos a duplicata
-- do registro público para não contornar o controle de autorização.
update public.ppe_settings
set content = content - 'mentors',
    updated_at = now()
where id = 'program' and content ? 'mentors';

comment on table public.ppe_profiles is
  'Perfis de equipe, mentoras e mentoradas. Leitura pública somente quando public_authorized e visible forem true; escrita exclusiva do admin.';

commit;