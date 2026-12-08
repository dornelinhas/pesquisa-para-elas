# Como gerenciar as semanas pelo Admin

Você não precisa mexer no código para cadastrar ou alterar uma semana.

## Criar uma semana nova
1. Entre no Admin e abra a aba **Semanas**.
2. Clique em **+ Criar nova semana (rascunho)**.
3. Informe o número, o título e as datas, e clique em **Criar rascunho**.
4. A semana fica **não liberada**: nenhuma mentora ou mentorada a vê ainda.

## Preencher a semana
Abra a semana na lista. Os campos estão agrupados assim:
- **Links**: atividade no Classroom, materiais no Classroom e pasta de entregas (só mentoras).
- **Mentoradas veem**: título, datas, resumo, explicação, passo a passo e entrega.
- **Só mentoras veem**: como apoiar, perguntas, ação sugerida, acolhimento e momento de troca.
- **Textos do Classroom**: a publicação da semana.
- **Anexos**: aba Materiais (nome e link de cada arquivo).

Cada lista ("Passos", por exemplo) tem um item por linha.

## Publicar (liberar)
Marque **Publicada** e clique em **Salvar**. O painel das mentoradas e o das mentoras mostram a semana ao recarregar a página.
Para ocultar de novo, desmarque e salve.

## Confirmação
- Aparece **"Salvo no banco"** somente depois que o banco confirma a gravação.
- Se der erro, a mensagem diz o motivo (por exemplo, sessão expirada ou permissão).
- Depois de salvar, a lista é recarregada com o que está gravado.

## Formulários e grupos
- **Formulários**: a data de liberação e o link de cada público. O link só aparece quando estiver publicado.
- **Links e mentoras**: Classroom, guias, calendário, grupo das mentoras e grupo das mentoradas.

## Resumo e avisos
- **Resumo**: mostra quantas semanas estão publicadas, quais estão em preparação, quais não têm resumo, os próximos encontros e as propostas recebidas. Os botões “Abrir” levam direto à aba.
- **Avisos**: cada aviso tem título, texto, público (todas, só mentoras ou só mentoradas), período e a opção de desligar. Avisos de mentoras não chegam às mentoradas: o filtro é feito no servidor.
- **Anexos**: no formato `Nome | https://… | tipo` (tipo opcional: PDF, Vídeo, Artigo, Documento, Site).
- **Alterações não salvas**: o admin avisa antes de trocar de aba ou fechar a página com alterações não salvas.

## Ordem das semanas
Use **↑ Subir na ordem** e **↓ Descer na ordem** no card da semana. A ordem muda só a exibição; o número da semana não muda. Assim você não precisa renumerar o banco.

## Histórico
A aba **Histórico** mostra quem salvou ou excluiu cada item, quando e o quê. O histórico não pode ser apagado pelo site.
Para ativá-lo, rode uma vez o arquivo `supabase/historico_alteracoes.sql` no SQL Editor do Supabase. Sem esse SQL, o admin continua salvando normalmente; só o histórico fica vazio.

## Prévia
No card de cada semana, o botão **Prévia** mostra como a semana fica, sem sair do admin. Também há links para abrir a semana no painel das mentoradas e no das mentoras.

## Liberação automática
Em cada semana há os campos **Liberar sozinha nesta data** e **Segurar**:
- Com data preenchida, a semana é liberada sozinha naquele dia (horário de Fortaleza), sem precisar mexer no admin.
- **Segurar** impede a liberação automática, mesmo com data passada. Use quando quiser atrasar uma semana.

## Modelo de semana
- **Salvar como modelo** guarda a estrutura da semana atual (títulos e campos).
- Ao criar uma semana nova, marque **Usar modelo** para começar a partir dele.

## Respostas dos formulários
No **Resumo**, anote quantas pessoas já responderam cada formulário e clique em **Salvar respostas**.

## Backup
No **Resumo**, **Baixar backup completo** gera um arquivo JSON com todo o conteúdo do banco. Guarde esse arquivo em lugar seguro.

## Visitas (sem cookies)
O **Resumo** mostra as visitas dos últimos 30 dias, por página. A contagem é anônima: não guardamos quem visitou, IP nem cookies. Para ativar, rode uma vez `supabase/visitas_e_backup.sql` no SQL Editor do Supabase. Visitantes que ativarem “não rastrear” no navegador não são contados.

## Indicações e publicações
Na aba **Indicações e publicações** (grupo “Conteúdo dos painéis”), cadastre livros, artigos, publicações, podcasts e vídeos. Cada item tem tipo, título, autoria, link (precisa começar com https://), comentário e a opção “Ativa”. Os itens ativos aparecem na seção “Indicações e publicações” dos dois painéis. O campo “Quem indicou” fica só no admin e não é mostrado nos painéis. Não precisa de SQL.

## Caixa de dúvidas
As mentoradas enviam dúvidas pelo painel (nome opcional). Na aba **Caixa de dúvidas**, responda e marque como **respondida**: a pergunta e a resposta passam a aparecer em “Perguntas respondidas” para todas, sem nome. Use **arquivada** para não publicar. Para ativar, rode uma vez `supabase/acompanhamento_e_duvidas.sql` no SQL Editor do Supabase.

## Acompanhamento das duplas
Na aba **Acompanhamento das duplas**, registre o último contato e o próximo encontro de cada dupla. O Resumo mostra as duplas sem contato há mais de 14 dias. Esta aba é só do admin e não aparece nos painéis. Guarde só datas e observações curtas.

## Combinados da dupla
Na aba **Combinados da dupla**, escreva o texto dos combinados (comunicação, limites, o que não compartilhar). Ele aparece nos dois painéis.

## Semanas: situação e busca
Na lista de semanas, cada card mostra a situação (Liberada, Segurada, Rascunho ou Oculta) em cor. A caixa de busca filtra pelo número ou pelo título.

## Habilidade e preparação da semana
Em cada semana há dois campos novos:
- **Habilidade trabalhada nesta semana** (ex.: comunicação, metas): as mentoradas veem a lista das habilidades das semanas liberadas e marcam as que já praticaram. A marcação fica só no navegador delas.
- **Preparação de 15 minutos para a mentora**: aparece só no painel das mentoras, na semana liberada mais recente que tiver texto. As mentoradas não recebem esse campo.

## Avaliação dos encontros
As mentoradas dão uma nota de 1 a 5 para a última semana liberada, de forma anônima. As médias por semana aparecem no Resumo. Para ativar, rode de novo `supabase/acompanhamento_e_duvidas.sql` (é seguro rodar outra vez).

## Novidades de uso do dia a dia
- **Verificar links** (grupo Configurações): testa anexos, formulários, Classroom, encontros e gravações. Mostra só os que falham.
- **Planilhas (CSV)** no Resumo: propostas, avaliações e respostas dos formulários, para abrir no Excel ou no Google Planilhas.
- **Gráficos** no Resumo: visitas por dia, respostas por formulário.
- **Imprimir semanas**: na aba Semanas, gera uma versão só de texto para revisar no papel.
- **Rascunho automático**: se a página fechar com algo escrito e sem salvar, o admin oferece restaurar ao voltar à aba. Descartar apaga.
- **Painéis**: busca nos materiais; contagem para o próximo encontro; checklist da semana (a mentorada marca o que fez, só no navegador dela).

## Lembretes de liberação por e-mail (opcional)
O Resumo lista as semanas e formulários que foram liberados e ainda não tiveram aviso. O envio só aparece se estas variáveis estiverem configuradas na Vercel (Settings → Environment Variables):
- `RESEND_API_KEY`: chave da conta Resend.
- `AVISOS_PARA`: e-mails das destinatárias, separados por vírgula.
- `AVISOS_DE`: remetente verificado no Resend.
Sem essas variáveis, o site continua funcionando; só o envio de e-mail fica desligado.

## Duplicar uma semana
Use **Duplicar em rascunho** no card da semana. Escolha um dos números livres mostrados. A cópia começa como rascunho (não aparece para ninguém) e a semana original não muda.
