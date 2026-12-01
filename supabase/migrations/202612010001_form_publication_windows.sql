-- Janela de publicação dos formulários do Pesquisa para Elas.
-- Preserva registros existentes e permite salvar rascunhos sem URL.
alter table public.ppe_form_links
  alter column url drop not null;

alter table public.ppe_form_links
  add column close_date date;

alter table public.ppe_form_links
  add constraint ppe_form_links_release_window_check
  check (close_date is null or release_date is null or close_date >= release_date);

drop policy if exists ppe_forms_released on public.ppe_form_links;
create policy ppe_forms_released
on public.ppe_form_links
for select
to anon, authenticated
using (
  published is true
  and (release_date is null or release_date <= (timezone('America/Fortaleza', now()))::date)
  and (close_date is null or close_date >= (timezone('America/Fortaleza', now()))::date)
);
