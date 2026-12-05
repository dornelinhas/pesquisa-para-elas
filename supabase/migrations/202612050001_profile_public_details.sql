alter table public.ppe_profiles
  add column if not exists linkedin_description text,
  add column if not exists linkedin_url text,
  add column if not exists contact_email text,
  add column if not exists contact_social text,
  add column if not exists contact_social_url text,
  add column if not exists research_project text,
  add column if not exists research_project_url text,
  add column if not exists experience text,
  add column if not exists message text,
  add column if not exists external_url text,
  add column if not exists external_label text;

comment on column public.ppe_profiles.linkedin_description is
  'Texto opcional sobre a trajetória profissional compartilhada no perfil público.';
comment on column public.ppe_profiles.contact_email is
  'E-mail de contato que só é exposto em perfis autorizados e visíveis.';
comment on column public.ppe_profiles.research_project is
  'Descrição opcional de projeto de pesquisa compartilhado pela pessoa.';
comment on column public.ppe_profiles.message is
  'Mensagem opcional para quem está chegando ao programa.';
