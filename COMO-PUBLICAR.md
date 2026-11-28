# Como publicar (faça na ordem)

## 1. GitHub
1. Extraia o ZIP.
2. No repositório: **Add file → Upload files**.
3. Arraste TUDO o que está dentro da pasta extraída (pastas e arquivos).
4. Marque **Create a new branch for this commit and start a pull request** e confirme. Abra o pull request.
5. Espere o link de **Preview** da Vercel e teste: página inicial, abas, `/mentoras/` e `/mentoradas/`.
6. Se estiver certo, **Merge pull request**.
7. Na Vercel, em **Deployments**: como você usou o Instant Rollback, a publicação nova pode não ir ao ar sozinha. Abra o menu **⋯** da mais recente → **Promote to Production**.

## 2. Supabase (para o login e o admin funcionarem)
1. **SQL Editor → New query**: cole todo o arquivo `supabase/site_admin.sql` e clique em **Run**. Não rode os outros arquivos SQL.
2. **Authentication → Users → Add user → Create new user**, marcando **Auto Confirm User**. Crie três, cada um com sua senha:
   - pesquisaparaelasoficial+mentora@gmail.com
   - pesquisaparaelasoficial+mentorada@gmail.com
   - pesquisaparaelasoficial+admin@gmail.com
3. Em **Authentication → Sign In / Providers**, desligue **Allow new users to sign up**.

No site, a pessoa escolhe o usuário (mentora, mentorada ou admin) e digita a senha.
Use senhas longas e que não tenham sido escritas em conversas.

## 3. Testar e ligar a proteção
1. Abra `/entrar.html` e teste os três logins.
2. Só depois: Vercel → **Settings → Environment Variables** → crie `PROTECAO` com o valor `on` (Production e Preview).
3. **Deployments → ⋯ → Redeploy**.

Sem o `PROTECAO=on`, os painéis das mentoras e mentoradas continuam abertos a quem tiver o link.

## Usar o admin (`/admin/`)
- **Editar site:** escolha a página, clique no texto e escreva. Para fotos, links e blocos, use os botões. Depois, **Salvar e publicar**.
- Para adicionar uma pessoa, parceiro ou publicação: clique em um card, use **Selecionar bloco maior** até marcar o card todo, **Duplicar** e edite.
- **Semanas, Agenda, Formulários:** mudam o conteúdo dos painéis.
- Publique foto e nome somente com autorização (dos responsáveis, no caso de menores).

## O que o admin não faz
Não redesenha o layout livremente nem muda os textos fixos de dentro dos painéis (títulos e "Como posso apoiar?").
