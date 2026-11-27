begin;
create table public.ppe_form_links (
 number integer not null check(number between 1 and 6),
 audience text not null check(audience in ('mentora','mentorada')),
 release_date date not null,
 url text not null check(url like 'https://forms.gle/%' or url like 'https://docs.google.com/forms/%'),
 primary key(number,audience)
);
alter table public.ppe_form_links enable row level security;
revoke all on public.ppe_form_links from public,anon,authenticated;
grant select on public.ppe_form_links to anon,authenticated;
create policy ppe_forms_released on public.ppe_form_links for select to anon,authenticated using(release_date <= (now() at time zone 'America/Fortaleza')::date);
create policy ppe_notifications_private on public.ppe_email_notifications for all to anon,authenticated using(false) with check(false);
insert into public.ppe_form_links(number,audience,release_date,url) values
(1,'mentora','2026-11-12','https://forms.gle/jnCQKTHaWaD44231A'),
(2,'mentora','2026-11-30','https://forms.gle/MCt1fowtsdrTYPFP7'),
(3,'mentora','2026-12-14','https://forms.gle/jng2SBxefVb99KEz8'),
(4,'mentora','2027-01-18','https://forms.gle/SbQbK1TpHdZfVYbN9');
commit;
