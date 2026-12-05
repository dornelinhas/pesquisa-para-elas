alter table public.ppe_profiles
  add column if not exists editions text[] not null default '{}'::text[],
  add column if not exists include_future_editions boolean not null default false;

update public.ppe_profiles
set editions = array['2026']::text[]
where audience in ('mentora', 'mentorada')
  and cardinality(editions) = 0;

comment on column public.ppe_profiles.editions is
  'Edições em que o perfil pode aparecer publicamente, se também estiver autorizado e visível.';
comment on column public.ppe_profiles.include_future_editions is
  'Quando verdadeiro, o perfil também aparece nas edições posteriores a 2026.';
