# Pesquisa para Elas — painel das mentoras

Painel preparado em 18/11/2026, com 15 semanas e 18 registros de encontros do calendário enviado. Paleta Essencial do Guia de Marca Pesquisa para Elas: roxo #542099, amarelo #F4C542, lavanda #E5E0EC, off-white #F7F5F0 e grafite #29252D.

## O que está pronto

- Histórico das Semanas 1 a 4, distinguindo títulos publicados, propostas dos documentos e informações ainda não comprovadas.
- Atividades e apoio específico às mentoras nas Semanas 5 a 15.
- Calendário mensal, filtros por tipo de encontro e filtro de encontros sem convidada.
- Botão de manifestação de interesse para encontros futuros sem convidada.
- Download da data em formato .ics, sem inventar horários.
- Anexos editáveis das Semanas 5 a 15 e originais fornecidos da Semana 4.
- Versão para impressão do guia completo.
- Layout adaptável a celular, busca por tema e navegação por teclado.

## Estado da publicação

Publicado em 18/11/2026 em https://pesquisa-para-elas-mentoras.vercel.app, com Supabase conectado. O acesso sem login foi autorizado pela coordenação e liberado na Vercel. O endpoint de conteúdo foi verificado na publicação e retornou 15 semanas, 18 registros de agenda e formulário habilitado. A prévia offline permanece com opção de copiar a manifestação, sem simular envio.

Projeto Vercel: `prj_sRebQdUoNm0eQN2SnkEBxWDV09px`. Projeto Supabase: `gyjtulsrrumjyybygmcz`, organização Pesquisa para elas, região São Paulo. A coordenação consulta manifestações em `ppe_interests` pelo painel do Supabase. Há uma rotina autorizada de verificação horária de novas contribuições, com envio por Gmail para esquisapraelasoficial@gmail.com.

## Banco de dados

Aplicar `supabase/schema.sql` em um projeto novo e depois `supabase/seed.sql`. Antes de aplicar em projeto existente, conferir conflitos de nomes. Não executar novamente os arquivos sem revisar: os scripts criam tabelas e inserem dados iniciais, não sobrescrevem uma instalação anterior.

Tabelas:

| Tabela | Uso | Acesso público |
| --- | --- | --- |
| ppe_weeks | Conteúdo e links de cada semana | Leitura das linhas visíveis |
| ppe_events | Datas, tema, convidada, links e abertura para propostas | Leitura das linhas visíveis |
| ppe_settings | Links gerais e informações do programa | Leitura do registro program |
| ppe_profiles | Cards da equipe, mentoras e mentoradas | Leitura somente dos perfis autorizados e visíveis |
| ppe_interests | Nome, e-mail e proposta de uma mentora | Inserção limitada; nenhuma leitura ou atualização |

As tabelas usam RLS. Contribuições só entram com consentimento e status pending. Podem se referir a um evento futuro aberto ou a uma sugestão geral (event_id nulo). A restrição única de evento/e-mail evita cadastros repetidos. O formulário é uma manifestação não autenticada: o nome e o e-mail precisam ser verificados pela coordenação antes de confirmar uma convidada. As notificações são enviadas por uma automação do ChatGPT a cada hora, usando os conectores Supabase e Gmail. Isso depende de as conexões permanecerem ativas; não é um envio instantâneo pelo servidor Vercel.

A coordenação consulta e atualiza registros pelo painel do Supabase. Ao confirmar uma convidada, atualizar `content.speaker`, `content.speaker_status` para `confirmada` e `content.accept_interest` para `false` em ppe_events. Ao mudar a data, manter `event_date` e `content.date` iguais. Informações de horário e link ficam em `content.time` e `content.meeting_url`.

Para atualizar uma semana, editar o JSON content de ppe_weeks, mantendo number igual ao campo number da tabela. Os links específicos são classroom_url e materials_url. Os anexos oficiais e as entregas continuam no Classroom.

## Vercel

Configuração preparada: framework Other, comando `npm run build`, saída `dist`, funções em `api/`, Node 22 ou superior. Não há dependências externas. Configurar `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` no projeto Vercel. Não usar chave secret nem service_role no navegador ou nos arquivos. A chave publicável só alcança o permitido pelas políticas do banco.

O endpoint /api/content lê o currículo publicado e usa cache de até 60 segundos. O endpoint /api/interests valida o formulário e insere usando as permissões públicas restritas. A interface só mostra sucesso após resposta 201. Se o banco estiver indisponível, o currículo de referência continua disponível e não há falsa confirmação de envio.

Publicar o conteúdo curricular não concede acesso aos documentos privados do Drive nem à sala do Classroom. Antes de divulgar às mentoras, definir o público do site na Vercel e conferir as permissões dos links externos.

## Pendências de conteúdo

1. Links específicos das futuras atividades no Classroom. Os links da sala, guias beta, grupo de mentoras e pastas de entregas das Semanas 2 a 4 já foram adicionados.
2. Enunciados completos das Semanas 1 a 3: os prints confirmam títulos, não todas as instruções nem a conclusão por cada participante.
3. Horários, temas e convidadas das palestras/workshops; sugestões editoriais estão identificadas.
4. Produto final e duração das apresentações.
5. Datas históricas divergentes: preservou-se o calendário; notas registram datas do Classroom. As Semanas 1 e 2 compartilham 18/10 no calendário original.
6. O calendário é uma importação da exportação enviada, não uma sincronização automática com a Agenda.

## Verificação

`npm run build` confere as 15 semanas, os 18 registros de agenda e todos os anexos. `npm test` verifica validação, recusa de outra origem e falha explícita quando o banco não está configurado. A interface foi conferida no navegador em desktop e em largura de 390 pixels. No Supabase, a inserção pública restrita foi testada em transação revertida; leitura e atualização pública de manifestações foram negadas. O diagnóstico de segurança retornou zero alertas. A publicação respondeu HTTP 200 em `/api/content`, com as 15 semanas e os 18 registros de agenda esperados. Um teste real de sugestão geral foi enviado no site e identificado como Teste técnico do painel; seu aviso Gmail foi enviado e registrado, e seu status foi marcado declined para não ser tratado como proposta real.

## Documentação técnica consultada

- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/getting-started/api-keys
- https://vercel.com/docs/project-configuration/vercel-json
- https://vercel.com/docs/functions/runtimes/node-js

## Atualização de 18/11/2026 — links, formulários e avisos

- Área Formulários obrigatórios: datas 12/11/2026, 30/11/2026, 14/12/2026, 18/01/2027, 01/02/2027 e 15/02/2027. Esta orientação posterior da coordenação substitui as datas de formulários da exportação original; as demais datas do currículo foram preservadas.
- Links 1 a 4 das mentoras associados às quatro primeiras datas, conforme confirmação da coordenação. Faltam apenas links 5 e 6 das mentoras. Esta aba é exclusiva das mentoras; a área das mentoradas será criada posteriormente. Todos os formulários das mentoras são obrigatórios até o fim do programa. As datas indicam liberação, não fechamento.
- A tabela ppe_form_links aplica RLS por release_date no fuso America/Fortaleza. URLs futuras não estão no data.json, no código publicado ou na resposta pública da API. O site não controla quem já possui um link direto do Google Forms.
- O painel não lê respostas nem marca participantes como tendo respondido.
- A automação horária “Contribuições Pesquisa para Elas” encaminha propostas ao endereço exato informado: esquisapraelasoficial@gmail.com. Antes de enviar, confere a marca PPE-PROPOSTA-UUID em Enviados; o histórico privado fica em ppe_email_notifications. Não confirma convidadas e não responde às proponentes. ID de manutenção da automação: Automation_39a2084aba34819196308cd0ead1a3e0.
- Teste integrado: sugestão geral registrada pela interface, e-mail de teste enviado pelo Gmail (ID 1a1f0af56dc5a85f). O envio foi aceito pelo Gmail; a leitura ou entrega na caixa destinatária não foi verificada.
- Diagnóstico de segurança após as alterações: zero alertas. Teste com papel anon mostrou somente o formulário 1 e negou leitura das propostas e do histórico de e-mails.

### Recriar uma instalação nova

Após schema.sql e seed.sql, aplicar notifications.sql, update_links.sql, form_links.sql e update_form_dates.sql. Não reaplicar esses arquivos em uma instalação existente. O script prepare_data.py representa a importação original e não deve ser usado para sobrescrever as atualizações atuais.

### Manutenção

Para adicionar um formulário, inserir em ppe_form_links o número 1 a 6, audience mentora ou mentorada, release_date conforme a data aprovada e url fornecida pela coordenação. Para consultar propostas, usar ppe_interests no painel Supabase; ppe_email_notifications registra o envio. Nenhuma dessas duas tabelas tem leitura pública. As permissões dos arquivos do Google Drive e Classroom continuam sendo controladas pelo Google.

## Organização editorial e identidade visual

A biblioteca contém os oito guias localizados na pasta informada pela coordenação, com títulos originais e links diretos. A associação às semanas é uma sugestão complementar por tema, sem criar leitura obrigatória. Os PDFs originais permanecem no Drive.

A página #publicacoes contém 33 blocos, três por semana de 5 a 15: atividade, material de apoio e orientação exclusiva à mentora. Cada bloco pode ser copiado; os textos também estão em dist/docs/publicacoes-classroom.md. A atividade mantém o mesmo Plano iniciado na Semana 4, usa uma entrega por semana e não exige aprovação da mentora.

Para reproduzir uma instalação nova, aplicar também update_publications.sql após as demais atualizações. O documento de trabalho Google Docs recebeu os links atuais da sala, contato das mentoras e catálogo dos guias.

Foram preservados os originais da Semana 4 e os 22 anexos editáveis das Semanas 5 a 15. A publicação dessas atividades no Classroom continua a cargo da equipe, conforme o fluxo solicitado. A área das mentoradas permanece para uma etapa posterior. Horários, convidadas, formato final do trabalho e links dos formulários 5 e 6 dependem de informação da coordenação.


## Mural e agenda — revisão de 19/11/2026

O mural segue os 30 nomes da coluna Nome da aba mentoras aprovadas, conforme confirmação explícita da coordenação, terminando com Ana Carolina Moreira da Costa. O cruzamento normalizado com a coluna de nome da aba Inscrição - Mentoras não retornou correspondências exatas. As apresentações permanecem em aberto; nenhuma bio foi atribuída por semelhança ou por posição da linha. Publicam-se somente nome e áreas fornecidas, sem contatos, idades, Lattes ou planilha original.

O diretório está organizado por área, com busca e filtros, sem flores ou fundos decorativos nos perfis. A agenda oferece calendário mensal, lista de todo o programa, busca, filtros de tipo e período e detalhes de preparação e conexão com a semana. Temas sugeridos e informações pendentes estão identificados. O percurso oferece visualização de entregas e blocos expansíveis de orientações.

Catálogo público: scripts/mentor_catalog.json, dist/data.json e ppe_settings.content.mentors. São 30 perfis. Fotos e bios futuras serão incorporadas quando fornecidas pela coordenação.


## Atualização: site completo (28/11/2026)

- Site público na raiz (`dist/*.html`), painel das mentoras em `/mentoras/`, das mentoradas em `/mentoradas/`, login em `/entrar.html` e admin em `/admin/`.
- Conteúdo e anexos dos painéis ficam em `private/` e são entregues pela API.
- `PROTECAO=on` exige login nos painéis. O admin sempre exige login.
- Banco: executar uma vez `supabase/site_admin.sql`. Passo a passo em `COMO-PUBLICAR.md`.
- As políticas de leitura antigas das tabelas ppe_ não foram alteradas: quem tiver a chave publicável (que o site não envia ao navegador) ainda lê esses dados direto no Supabase.
- `Painel_Mentoras_PREVIA.html` é uma prévia antiga e não é publicada.


## Melhorias visuais e editoriais — branch de revisão (28/11/2026)

- Prévia em branch separada: identidade ajustada à opção “Principal” recebida na folha de referências; os logos enviados do STEM para as Minas e do Pesquisa para Elas foram aplicados nos cabeçalhos.
- Página inicial: caderno reorganizado para evitar cortes, cards coloridos, novidades com as publicações 2024 e 2025 e a matéria do blog publicada em 9/10/2025. A chamada de inscrições 2026 foi removida da lista de novidades, pois está encerrada.
- Sobre: ilustração do caderno em layout responsivo, objetivos e áreas em cartões coloridos e indicação de um dado histórico do Ipea com contexto e link da fonte.
- Pesquisa 2026: cartões do andamento com cores diferenciadas e simpósio indicado para fevereiro de 2027; dia e horário exatos permanecem pendentes de confirmação.
- Publicações: 2024 ligada à página da Amplla Editora; a editora da publicação 2025 aparece como Wissen Editora (não “Wise”), conforme o catálogo oficial.
- Contato para dúvidas e parcerias: o botão abre o aplicativo de e-mail endereçado a pesquisaparaelasoficial@gmail.com. A pessoa revisa e envia a mensagem manualmente.
- A navegação e a estrutura atual dos painéis das mentoras foram preservadas. As novas mudanças de perfis e banco estão detalhadas na seção de atualização abaixo; a edição integral por blocos de todos os componentes dinâmicos ainda permanece para uma etapa posterior.
- Pendências de conteúdo: nomes e cargos autorizados da equipe; data exata do simpósio final; links e materiais aprovados para as mentoradas; fotos, bios e autorizações de publicação das participantes, mentoras e equipe.


## Atualização 28/11/2026 — perfis, painel das mentoradas e consentimento

- Criada a tabela aditiva `public.ppe_profiles`; nenhuma tabela existente foi recriada e nenhum script `schema.sql` ou `seed.sql` foi reexecutado.
- Os 30 perfis de mentoras que estavam no registro público do programa foram copiados para a nova tabela, preservando nome, área e mini bio. O campo antigo de mentoras foi removido do JSON público depois da cópia. Os dados continuam no novo registro, com autorização e visibilidade desativadas, até revisão individual no admin.
- RLS permite leitura pública apenas quando `public_authorized = true` e `visible = true`. Inclusão, edição e exclusão são permitidas somente para a conta admin já definida no projeto. A API também exige sessão admin.
- O admin agora tem a aba **Pessoas e murais**, com edição de nome, vínculo, área, mini bio, foto, descrição acessível, ordem, autorização, exibição, ocultação e exclusão confirmada. Upload usa o bucket público `site`; uma imagem só aparece após registro de autorização e ativação de exibição.
- Equipe e mentoradas não receberam nomes, fotos ou bios inventados. Seus murais ficam como “Em breve” até a equipe incluir conteúdo autorizado.
- A área das mentoradas aproveita o mesmo conjunto de semanas, eventos, materiais e links de formulários liberados pela API, com projeção sem as orientações exclusivas das mentoras. Acrescentei busca no percurso, filtros na agenda, caderno de bordo local no navegador e mural com dados autorizados. As anotações do caderno não são enviadas ao banco.
- O menu público deixa `Pesquisa 2026` como edição corrente; o menu **Edições** contém apenas 2024 e 2025. O favicon e os cabeçalhos usam a identidade enviada pela coordenação.
- Migração aplicada ao projeto conectado: `20261128053843_ppe_profiles_with_public_authorization`. Arquivo: `supabase/migrations/20261128053843_ppe_profiles_with_public_authorization.sql`.
- Até marcar a autorização dos perfis existentes, o mural público não exibirá os 30 nomes. A equipe pode revisá-los e liberar cada perfil individualmente em `/admin`.

### Conferência operacional

- Tabela criada com 30 perfis migrados.
- Nenhum perfil foi liberado ao público pela migração.
- O registro legado `mentors` foi removido de `ppe_settings` depois de copiado; outros campos do programa foram preservados.
- Acesso público à nova tabela é filtrado no banco por RLS; o endpoint da equipe não retorna campos além do perfil público.


## Revisão de navegação e área das mentoradas — 28/11/2026

- O cabeçalho passou a exibir somente a logo do Pesquisa para Elas; a marca STEM para as Minas permanece no rodapé.
- Novidades antigas e links do blog foram retirados da página inicial; a seção agora destaca o Café com Pesquisa de 29/11/2026 às 19h e direciona às edições publicadas. Os cards foram compactados.
- O card “Fale com a equipe” foi removido; o botão de mensagem e a seção de próxima chamada permanecem.
- A página Sobre deixou os passos mais evidentes como links e removeu a ilustração de livro desconectada da narrativa.
- A área das mentoradas ganhou atalhos para grupo, guias, materiais e primeiro formulário usando os links fornecidos. O endereço de Classroom informado é uma pasta do Drive, por isso está identificado como acesso a materiais. O calendário fica pendente de um link próprio, se ainda não estiver configurado no conteúdo do programa.


## Revisão de acesso, formulários e layout (28/11/2026)

- O título público foi padronizado como **Pesquisa para Elas 2026**; os nomes “Espaço das mentoras” e “Espaço das mentoradas” continuam exclusivos dos painéis.
- Os painéis abrem diretamente pelos links. A leitura do conteúdo compartilhado e dos arquivos vinculados fica acessível a quem tiver o link; operações de administração continuam exigindo a sessão de admin.
- O endpoint público separa os dados das mentoradas das orientações específicas das mentoras e respeita as linhas visíveis/autorizadas no Supabase.
- O Classroom das mentoradas usa a sala correta. O formulário 1 aparece como liberado, enquanto a data prevista e o botão de publicação são campos distintos no painel admin.
- A migração aditiva `supabase/migrations/20261128_ppe_public_panels_and_form_publication.sql` adiciona o indicador `published` aos links, permite ausência de data prevista, autoriza leitura pública apenas dos formulários publicados, registra o Formulário 1 das mentoradas e atualiza o horário confirmado do Café com Pesquisa. Não recrie tabelas nem reaplique `schema.sql` ou `seed.sql`.
- O painel admin continua protegido; nele, os perfis mantêm as verificações de autorização para publicar nome, bio e foto. A área de perfil agora mostra prévia de URL ou arquivo enviado e informa o resultado do salvamento.

## Revisão 28/11/2026 — terceira rodada

- Links confirmados pela coordenação: Classroom `https://classroom.google.com/c/ODg5NDc2MjI2NTMz?cjc=6hjgjen7` e Formulário 1 `https://forms.gle/U12xVoMArN36rUGD9`. Também em uso: grupo das mentoradas (WhatsApp) e guias beta (pasta do Drive), todos em `private/data.json` na chave `mentee_links`.
- Painel das mentoradas: área "Acessos do programa" com cards (Classroom, grupo, guias beta, Formulário 1 quando publicado e calendário). Sem link preenchido, o card mostra "Em breve" e não fica clicável.
- Admin: CSS reescrito; agenda e semanas com campos legíveis (campos JSON internos são preservados, não editados); foto com arrastar-e-soltar, prévia e texto alternativo no próprio campo. Corrigido erro de escopo que quebrava a prévia de foto e mensagem falsa de "Salvo" ao abrir abas.
- Início: abas do caderno em 2×2 no celular; contagem regressiva do Café (29/11, 19h); busca nas perguntas frequentes (`assets/home.js`); cards de novidades compactos; seção "Manual das mentoras" como espaço reservado.
- Sobre: reescrita em capítulos (por que existe, como a mentoria acompanha com etapas clicáveis, dados e referências do Ipea, objetivos, áreas). As âncoras levam às seções próprias de cada etapa.
- Estatísticas do painel das mentoras e rolagem horizontal em 768 px corrigidas.
- Importante: início, Sobre, cabeçalho e rodapé podem ser sobrepostos por conteúdo salvo em `ppe_site` pelo admin. Se a mudança não aparecer, use "Voltar ao original" na página correspondente.
- Pendente: aplicar no Supabase as migrações de formulários e do Café, se ainda não estiverem aplicadas. Card "Fale com a equipe" existe apenas no conteúdo salvo do banco; remova-o pelo admin.

## Revisão 28/11/2026 — quarta rodada

- Início: contagem regressiva automática removida. A data e o horário do Café são textos editáveis em "Editar site" (página Início). O link público da videochamada saiu da página; as informações de acesso ficam para as participantes, pelos canais do programa.
- Início: "Ver todas as publicações e novidades" leva a `publicacoes.html`, página nova com novidades e edições. O bloco "Manual das mentoras" foi substituído por um bloco "Conheça o programa" para o público geral (Pesquisa 2026, Equipe e Sobre).
- Início: perguntas frequentes voltaram ao layout anterior, sem campo de busca, com cada pergunta em uma cor. A imagem do registro visual mantém a proporção (sem esticar).
- Sobre: capítulo 1 explica a necessidade do programa (autoestima, pertencimento e ampliação da presença de mulheres em STEM). Capítulo 3 traz três dados com fonte: Força Meninas (via Educa Mais Brasil, 2023), relatório UNESCO e British Council (2021) e artigo da PROA (2022). Cada número aparece com o contexto da pesquisa; o 14% do Ipea continua com a ressalva de que é histórico.
- Admin: nova aba "Materiais" para adicionar, editar e excluir guias da biblioteca (`ppe_settings`, chave `guide_catalog`) e anexos de cada semana (`ppe_weeks`, campo `files`). Links precisam começar com https://.
- Agenda e mural: a agenda é uma única lista que alimenta os painéis das mentoras e das mentoradas. Pessoas e murais (equipe, mentoras e mentoradas) já permitem adicionar, editar, reordenar e excluir perfis.
- Fontes dos dados da página Sobre: educamaisbrasil.com.br (17/02/2023), britishcouncil.org.br (relatório de 2021) e proa.org.br (17/10/2022). Conferir se os números ainda são os mais recentes antes de publicar.

## Revisão 28/11/2026 — conteúdos editáveis (quinta rodada)

- Novo admin "Conteúdos do site": listas editáveis para linha do tempo, notícias, depoimentos, trabalhos publicados, agenda pública e áreas de pesquisa (adicionar, editar, ordenar com ↑ ↓ e excluir), mais endereços e contatos. Salva em `ppe_site` (slugs `conteudos` e `links`). Lista vazia oculta o bloco no site.
- Site público: `assets/conteudos.js` renderiza os blocos (`data-conteudo`) e aplica os links (`data-link`: email, instagram, site) no rodapé de todas as páginas. Sem conteúdo salvo, valem os padrões do próprio arquivo.
- Novidades: quiz "Em que etapa da pesquisa você está?" (Sobre); agenda pública com "Adicionar ao calendário" (.ics); áreas de pesquisa com exemplo de pergunta.
- Acessibilidade: botão "Aa" em todas as páginas, com texto maior e alto contraste (preferência guardada neste navegador).
- Segurança: a API aceita apenas texto nos blocos e links (sem HTML), com limites de tamanho.
- Pendências: domínio próprio (ex.: pesquisaparaelas.org.br) e nome do projeto na Vercel são configurados no painel da Vercel, não no código; o campo "Endereço do site" só guarda o valor. Painel das mentoras: o nome do projeto na Vercel ainda contém "mentoras" no endereço. Não identifiquei a tela exata que aparece como "mentoras" na página inicial; se puder enviar uma captura, corrijo.
- Aplicar as migrações de formulários e do Café no Supabase, se ainda não estiverem aplicadas.


## Atualização de 1º de dezembro de 2026

- Adicionada a seção FAQ ao painel das mentoras. As respostas podem ser editadas no admin em **Textos dos painéis → FAQ das mentoras**.
- Incluído um guia de conversa para as semanas 1 a 15, baseado nas orientações já cadastradas para cada semana.
- O admin agora separa formulários por público, mostra estado, data de liberação e data de encerramento e permite salvar rascunhos sem link.
- Adicionada a coluna `close_date` e uma política de leitura que disponibiliza o link apenas entre as datas configuradas. A migração aditiva está em `supabase/migrations/202612010001_form_publication_windows.sql`.
- O Formulário 2 foi configurado separadamente para mentoras e mentoradas, usando o link informado pela coordenação. O período pode ser ajustado no admin.
- Os painéis mostram a data final de resposta quando ela é configurada. As entregas continuam sendo feitas no Classroom.


## Atualização de 30/11/2026 — confirmação de salvamento no admin

As rotas de edição do admin agora exigem confirmação do Supabase antes de informar que uma alteração foi salva. Isso vale para formulários separados por público, semanas e atividades, agenda, materiais e links, textos dos painéis, perfis e páginas do site. Após cada gravação, a API confere a linha devolvida pelo banco e faz uma releitura autenticada. Se o banco não confirmar a gravação ou a releitura, a interface mostra erro em vez de indicar sucesso. Exclusões e restaurações também são conferidas após a ação. A atualização não exige migração nem altera registros automaticamente.
