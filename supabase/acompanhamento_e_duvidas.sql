-- Acompanhamento das duplas, caixa de dúvidas e avaliação dos encontros. Execute no SQL Editor do Supabase.
-- Pode rodar de novo sem problema. Não altera dados existentes.
-- Acompanhamento: só a conta de admin lê e altera. Nunca aparece nos painéis.
-- Dúvidas: qualquer pessoa no painel envia; só o admin lê os nomes. Somente dúvidas respondidas e não arquivadas aparecem, sem nome, para todas.
begin;

create table if not exists public.ppe_acompanhamento (
  id text primary key check (char_length(id) between 1 and 100),
  dupla text not null check (char_length(dupla) between 2 and 120),
  mentora text check (mentora is null or char_length(mentora) <= 120),
  mentorada text check (mentorada is null or char_length(mentorada) <= 120),
  ultimo_contato date,
  proximo_encontro date,
  observacao text check (observacao is null or char_length(observacao) <= 1000),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.ppe_duvidas (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  nome text check (nome is null or char_length(nome) <= 80),
  texto text not null check (char_length(texto) between 5 and 1000),
  status text not null default 'nova' check (status in ('nova', 'respondida', 'arquivada')),
  resposta text check (resposta is null or char_length(resposta) <= 2000),
  respondida_em timestamptz
);

alter table public.ppe_acompanhamento enable row level security;
alter table public.ppe_duvidas enable row level security;

revoke all on public.ppe_acompanhamento, public.ppe_duvidas from anon, authenticated;
grant select, insert, update, delete on public.ppe_acompanhamento to authenticated;
grant select, insert, update, delete on public.ppe_duvidas to authenticated;
grant insert on public.ppe_duvidas to anon;
grant select (id, texto, resposta, respondida_em) on public.ppe_duvidas to anon;

drop policy if exists ppe_acompanhamento_admin on public.ppe_acompanhamento;
create policy ppe_acompanhamento_admin on public.ppe_acompanhamento for all to authenticated
  using ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com');

drop policy if exists ppe_duvidas_admin on public.ppe_duvidas;
create policy ppe_duvidas_admin on public.ppe_duvidas for all to authenticated
  using ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com');

drop policy if exists ppe_duvidas_enviar on public.ppe_duvidas;
create policy ppe_duvidas_enviar on public.ppe_duvidas for insert to anon, authenticated
  with check (status = 'nova' and resposta is null and respondida_em is null);

drop policy if exists ppe_duvidas_respondidas on public.ppe_duvidas;
create policy ppe_duvidas_respondidas on public.ppe_duvidas for select to anon
  using (status = 'respondida');

create table if not exists public.ppe_avaliacoes (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  semana int not null check (semana between 1 and 15),
  nota int not null check (nota between 1 and 5)
);
alter table public.ppe_avaliacoes enable row level security;
revoke all on public.ppe_avaliacoes from anon, authenticated;
grant insert on public.ppe_avaliacoes to anon;
grant select, insert, update, delete on public.ppe_avaliacoes to authenticated;
drop policy if exists ppe_avaliacoes_enviar on public.ppe_avaliacoes;
create policy ppe_avaliacoes_enviar on public.ppe_avaliacoes for insert to anon, authenticated with check (true);
drop policy if exists ppe_avaliacoes_admin on public.ppe_avaliacoes;
create policy ppe_avaliacoes_admin on public.ppe_avaliacoes for all to authenticated
  using ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'pesquisaparaelasoficial+admin@gmail.com');

commit;
