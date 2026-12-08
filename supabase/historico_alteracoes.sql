-- Histórico das alterações feitas no Admin. Execute UMA vez no SQL Editor do Supabase.
-- Não altera dados existentes. O histórico só pode ser lido e incluído pela conta de admin; não pode ser editado nem apagado.
begin;

create table if not exists public.ppe_historico (
  id bigint generated always as identity primary key,
  feito_em timestamptz not null default now(),
  quem text not null default coalesce(auth.jwt() ->> 'email', ''),
  acao text not null default 'salvou' check (acao in ('salvou', 'excluiu')),
  tabela text not null,
  chave text,
  resumo text
);

alter table public.ppe_historico enable row level security;
revoke all on public.ppe_historico from anon, authenticated;
grant select, insert on public.ppe_historico to authenticated;

drop policy if exists ppe_historico_ler on public.ppe_historico;
create policy ppe_historico_ler on public.ppe_historico for select to authenticated
  using ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com');

drop policy if exists ppe_historico_incluir on public.ppe_historico;
create policy ppe_historico_incluir on public.ppe_historico for insert to authenticated
  with check ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com');

commit;
