begin;
alter table public.ppe_interests alter column event_id drop not null;
alter table public.ppe_interests drop constraint ppe_interests_kind_check;
alter table public.ppe_interests add constraint ppe_interests_kind_check check(kind in ('palestra','oficina','indicacao','apoio','sugestao'));
create unique index ppe_general_unique on public.ppe_interests(lower(email),md5(message)) where event_id is null;
alter policy ppe_interest_submit on public.ppe_interests with check(
 status='pending' and consent=true and (event_id is null or exists(
 select 1 from public.ppe_events e where e.id=event_id and e.visible
 and e.event_date >= (now() at time zone 'America/Fortaleza')::date
 and (e.content->>'accept_interest')::boolean=true
 and e.content->>'speaker_status'='a_definir'
 and (e.content->>'speaker' is null or e.content->>'speaker'='')
 )));
create table public.ppe_email_notifications(
 interest_id uuid primary key references public.ppe_interests(id) on delete cascade,
 recipient text not null check(recipient='esquisapraelasoficial@gmail.com'),
 gmail_message_id text not null,
 sent_at timestamptz not null default now()
);
alter table public.ppe_email_notifications enable row level security;
revoke all on public.ppe_email_notifications from public,anon,authenticated;
comment on table public.ppe_email_notifications is 'Controle privado de avisos enviados pela automação via Gmail; sem acesso público.';
commit;
