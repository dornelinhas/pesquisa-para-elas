-- Estrutura revisada para o painel. Executar apenas no projeto do Pesquisa para Elas.
begin;
create table public.ppe_weeks (
 number integer primary key check(number between 1 and 15),
 content jsonb not null check((content->>'number')::integer=number),
 visible boolean not null default true,
 updated_at timestamptz not null default now()
);
create table public.ppe_events (
 id text primary key,
 event_date date not null,
 content jsonb not null check(content->>'id'=id and (content->>'date')::date=event_date),
 visible boolean not null default true,
 updated_at timestamptz not null default now()
);
create table public.ppe_settings (
 id text primary key,
 content jsonb not null,
 updated_at timestamptz not null default now()
);
create table public.ppe_interests (
 id uuid primary key default gen_random_uuid(),
 event_id text not null references public.ppe_events(id),
 name text not null check(length(trim(name)) between 2 and 120),
 email text not null check(length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 kind text not null check(kind in ('palestra','oficina','indicacao','apoio')),
 message text not null check(length(trim(message)) between 15 and 2000),
 consent boolean not null check(consent=true),
 status text not null default 'pending' check(status in ('pending','contacted','accepted','declined')),
 created_at timestamptz not null default now()
);
create unique index ppe_interests_event_email on public.ppe_interests(event_id,lower(email));
create index ppe_events_date on public.ppe_events(event_date);
alter table public.ppe_weeks enable row level security;
alter table public.ppe_events enable row level security;
alter table public.ppe_settings enable row level security;
alter table public.ppe_interests enable row level security;
revoke all on public.ppe_weeks,public.ppe_events,public.ppe_settings,public.ppe_interests from anon,authenticated;
grant select on public.ppe_weeks,public.ppe_events,public.ppe_settings to anon,authenticated;
grant insert(event_id,name,email,kind,message,consent,status) on public.ppe_interests to anon,authenticated;
create policy ppe_weeks_read on public.ppe_weeks for select to anon,authenticated using(visible);
create policy ppe_events_read on public.ppe_events for select to anon,authenticated using(visible);
create policy ppe_settings_read on public.ppe_settings for select to anon,authenticated using(id='program');
create policy ppe_interest_submit on public.ppe_interests for insert to anon,authenticated with check(
 status='pending' and consent=true and exists(
 select 1 from public.ppe_events e where e.id=event_id and e.visible
 and e.event_date >= (now() at time zone 'America/Fortaleza')::date
 and (e.content->>'accept_interest')::boolean=true
 and e.content->>'speaker_status'='a_definir'
 and (e.content->>'speaker' is null or e.content->>'speaker'='')
 )
);
comment on table public.ppe_interests is 'Manifestações não verificadas de interesse. Sem leitura pública. Não confirmam convidadas e não enviam notificações automaticamente.';
commit;
