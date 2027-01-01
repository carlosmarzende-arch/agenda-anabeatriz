# Agenda — Anna Beatriz Lash Designer

Site de agendamento online (HTML/CSS/JS puro, sem build).

| Peça | Para quê | Custo |
|---|---|---|
| **GitHub** | guarda o código e cada versão | grátis |
| **Vercel** | publica o site (link público com HTTPS) e atualiza sozinho a cada versão no GitHub | grátis (plano Hobby) |
| **Supabase** | banco de dados (serviços, horários, agendamentos) e login da Anna | grátis (plano Free) |

- Página das clientes: `index.html`
- Painel da Anna: `admin.html`
- Banco: `supabase/schema.sql`
- Requisitos: `docs/REQUISITOS.md`

---

## Passo a passo de publicação

### 1. GitHub — guardar o código
1. Crie conta em **github.com**.
2. **New repository** → nome `agenda-anabeatriz` → **Private** → **Create repository**.
3. Envie estes arquivos para o repositório (ou deixe o Claude enviar — ver “Atualizações pelo Claude”).

### 2. Supabase — banco de dados
1. Em **supabase.com** → **Start your project** → entre com o GitHub.
2. **New project** → nome `agenda-anabeatriz`, crie uma senha do banco (guarde), região **South America (São Paulo)**, plano **Free**.
3. Menu **SQL Editor → New query**: abra `supabase/schema.sql`, **troque `EMAIL_DA_ANA@gmail.com` pelo e-mail da Anna**, cole tudo e clique **Run**. Deve aparecer “Success”.
4. Menu **Authentication → Users → Add user → Create new user**: e-mail da Anna + senha, marque **Auto Confirm User**.
5. **Authentication → Sign In / Providers** (ou *Settings*): **desligue “Allow new users to sign up”** — assim ninguém mais cria conta.
6. **Project Settings → API** (ou *Data API / API Keys*): copie a **Project URL** e a chave pública **anon** (ou **publishable**).
   ⚠️ Nunca use a chave `service_role` / `secret` no site.
7. Cole os dois em `js/config.js`:
   ```js
   export const supabaseConfig = {
     url: "https://SEU-PROJETO.supabase.co",
     chave: "SUA-CHAVE-ANON-OU-PUBLISHABLE",
   };
   ```
   No mesmo arquivo preencha `whatsapp` (ex.: `5511999998888`) e `instagram`.
   Envie a alteração ao GitHub.

### 3. Vercel — colocar no ar
1. Em **vercel.com** → **Sign Up** → **Continue with GitHub** → plano **Hobby**.
2. **Add New… → Project** → escolha `agenda-anabeatriz` → **Import**.
3. *Framework Preset*: **Other**. Não precisa de Build Command. Clique **Deploy**.
4. Em ~30 s sai o link, ex.: `https://agenda-anabeatriz.vercel.app`.
   Para mudar: **Settings → Domains** → edite para `anabeatrizlash.vercel.app` (se estiver livre).
5. No Supabase → **Authentication → URL Configuration** → **Site URL**: coloque o link da Vercel.

### 4. Finalizar
1. A Anna entra em `SEU-LINK/admin.html` com o e-mail e senha do passo 2.4.
2. Aba **Serviços** → cadastra procedimentos (nome, preço, duração, foto) — ou “Carregar exemplos” e edita.
3. Aba **Horários** → expediente, folgas, antecedência.
4. Faça um agendamento de teste no celular e cancele no painel.
5. Link na bio do Instagram. ✅

---

## Atualizações pelo Claude
1. Conecte o GitHub ao Claude em **claude.ai/connect-github** (dê acesso ao repositório `agenda-anabeatriz`).
2. Abra uma sessão no **Claude Code** (claude.ai/code) selecionando o repositório.
3. Peça a mudança (“muda a cor”, “coloca o Pix na confirmação”…). O Claude altera, envia ao GitHub e a **Vercel publica sozinha** em ~1 minuto.

Serviços, preços, fotos, horários e folgas **a Anna muda sozinha no painel**, sem mexer no código.

## Manter o Supabase ativo
O plano grátis pausa o projeto após **7 dias sem nenhum acesso**. O arquivo `.github/workflows/manter-supabase-ativo.yml` faz uma consulta automática toda segunda e quinta para evitar isso (roda no GitHub, grátis). Se mesmo assim pausar, é só entrar no painel do Supabase e clicar **Restore** — nada é perdido.

## Testar no computador (modo demonstração)
Com `url`/`chave` vazios em `js/config.js`, o site funciona só no navegador, sem banco:
```bash
python3 -m http.server 8000
```
Abra `http://localhost:8000` e `http://localhost:8000/admin.html`.

## Segurança (resumo)
- Clientes só leem serviços/configuração e veem horários **ocupados** (sem nome/telefone).
- Agendamento passa por uma função do banco que **recalcula duração e valor** e **recusa sobreposição** de horários.
- Dados das clientes: só a Anna (e-mail definido em `schema.sql`) lê, edita e cancela.
