-- Contagem anônima de visitas (sem IP, sem cookie). Execute UMA vez no SQL Editor do Supabase.
begin;
create table if not exists public.ppe_visitas (
  dia date not null default ((now() at time zone 'America/Fortaleza')::date),
  pagina text not null check (char_length(pagina) between 1 and 80),
  total integer not null default 0,
  primary key (dia, pagina)
);
alter table public.ppe_visitas enable row level security;
revoke all on public.ppe_visitas from anon, authenticated;
grant select on public.ppe_visitas to authenticated;
drop policy if exists ppe_visitas_ler on public.ppe_visitas;
create policy ppe_visitas_ler on public.ppe_visitas for select to authenticated
  using ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com');

-- função que soma uma visita; quem visita (anônimo) só pode chamar esta função
create or replace function public.registrar_visita(p_pagina text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.ppe_visitas (dia, pagina, total)
  values ((now() at time zone 'America/Fortaleza')::date, left(p_pagina, 80), 1)
  on conflict (dia, pagina) do update set total = public.ppe_visitas.total + 1;
end $$;
revoke all on function public.registrar_visita(text) from public;
grant execute on function public.registrar_visita(text) to anon, authenticated;
commit;
