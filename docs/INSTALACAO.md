# Instalação do Aprisco (Supabase + Vercel)

Passos para colocar uma cópia do Aprisco no ar. Feitos uma vez só.

## 1. Banco de dados (Supabase)

1. Crie um projeto em supabase.com (região South America / São Paulo).
2. **SQL Editor → New query**: cole `supabase/esquema.sql` inteiro e clique em Run.
3. Convide o dono (e-mail em minúsculas):
   ```sql
   insert into public.convites (email, papel) values ('email-do-dono@exemplo.com', 'dono');
   ```
4. Copie a Project URL e a chave **publishable** (Project Settings → API) para `src/config.js`.
   Nunca use a chave secret/service_role no app.

## 2. E-mail com o código de acesso

O e-mail padrão do Supabase só envia para os membros do projeto e poucas vezes por hora,
e não permite editar o texto. Por isso é preciso um SMTP próprio.

**Authentication → Emails → SMTP Settings** → Enable custom SMTP (exemplo com Gmail):

| Campo | Valor |
|---|---|
| Host | `smtp.gmail.com` |
| Port | `465` |
| Username / Sender email | a conta do Gmail |
| Password | uma *senha de app* do Google (exige verificação em duas etapas) |

Depois, em **Magic Link** e **Confirm signup**, use:

- Subject: `Seu código de acesso ao Aprisco`
- Body:
  ```html
  <h2>Seu código de acesso</h2>
  <p>Digite este código no Aprisco:</p>
  <p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
  <p>Se preferir, <a href="{{ .ConfirmationURL }}">toque aqui para entrar</a> (abra no mesmo navegador do Aprisco).</p>
  <p>Se você não pediu este código, ignore este e-mail.</p>
  ```

Em **Authentication → Rate Limits**, ajuste os e-mails por hora (ex.: 30).

## 3. Publicação (Vercel)

1. Em vercel.com, entre com o GitHub → Add New → Project → escolha o repositório → Deploy.
2. No Supabase, **Authentication → URL Configuration**: Site URL = endereço da Vercel;
   Redirect URLs = `https://SEU-ENDERECO.vercel.app/**`.

Cada envio ao GitHub (branch `main`) atualiza o app sozinho.
