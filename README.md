# Agenda — Ana Beatriz Lash Designer

Site de agendamento (HTML/CSS/JS puro). Documento de requisitos: `docs/REQUISITOS.md`.

## Testar agora (modo demonstração)
```bash
cd agenda-anabeatriz
python3 -m http.server 8000
```
Abra `http://localhost:8000` (cliente) e `http://localhost:8000/admin.html` (painel).
Sem Firebase configurado, tudo fica salvo só no navegador.

## Publicar de graça (Firebase) — ~15 minutos

1. Entre em https://console.firebase.google.com com uma conta Google → **Adicionar projeto** (pode desativar o Google Analytics). Mantenha o plano **Spark (grátis)**.
2. **Build → Firestore Database → Criar banco** (modo produção, região `southamerica-east1` / São Paulo).
3. **Build → Authentication → Começar → E-mail/senha → Ativar.** Na aba *Usuários*, **Adicionar usuário** com o e-mail e uma senha para a Ana.
   (Em *Configurações → Ações do usuário*, desmarque "Ativar criação (cadastro)" para ninguém mais criar contas.)
4. **Configurações do projeto (engrenagem) → Seus apps → `</>` Web** → registre o app → copie o objeto `firebaseConfig` e cole em `js/config.js` (variável `firebaseConfig`).
   Preencha também `NEGOCIO.whatsapp` (ex.: `5511999998888`) e `NEGOCIO.instagram`.
5. Abra `firestore.rules`, troque `EMAIL_DA_ANA@gmail.com` pelo e-mail do passo 3. Em **Firestore → Regras**, cole o conteúdo e **Publicar**.
6. Publicar o site (escolha uma):
   - **Firebase Hosting:** `npm i -g firebase-tools && firebase login && firebase init hosting` (use o projeto existente, pasta pública `.`, **não** sobrescrever index.html) e depois `firebase deploy`. O endereço será `https://SEU-PROJETO.web.app`.
   - **GitHub Pages:** suba a pasta para um repositório → Settings → Pages → branch `main`. Em Firebase → Authentication → Configurações → *Domínios autorizados*, adicione `seuusuario.github.io`.
7. Entre em `/admin.html`, faça login, aba **Serviços** → cadastre os procedimentos (com fotos, preço e duração) e confira a aba **Horários**.
8. Coloque o link do passo 6 na bio do Instagram. 🎉

## Uso diário (Ana)
- **Agenda:** escolha o dia; rosa = marcado, verde = livre. Botão *WhatsApp* chama a cliente; *Cancelar* libera o horário; *+ Agendar* lança cliente que chamou por fora.
- **Serviços:** nome, preço, duração (múltiplos de 15 min) e foto.
- **Horários:** expediente por dia da semana, folgas e feriados.
