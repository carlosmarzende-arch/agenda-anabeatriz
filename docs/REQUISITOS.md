# Análise de requisitos — Agenda online · Ana Beatriz Lash Designer

## 1. Objetivo
Um link único (para o Instagram) onde a cliente vê os procedimentos de cílios e sobrancelhas, escolhe o que quer, vê **só os horários realmente livres** (considerando a duração de cada procedimento) e agenda sozinha. A Ana tem um painel privado para ver a agenda, gerenciar serviços e horários.

## 2. Usuários
| Perfil | Acesso | O que faz |
|---|---|---|
| Cliente | `index.html` (público, sem login) | Escolhe serviço(s), dia, horário, informa nome e WhatsApp |
| Ana (administradora) | `admin.html` (e-mail + senha) | Vê agenda, cancela, agenda manualmente, edita serviços/horários/folgas |

## 3. Requisitos funcionais

**Cliente**
- RF01 Ver lista de procedimentos com **foto, descrição, preço e duração**.
- RF02 Selecionar **um ou mais** procedimentos (ex.: cílios + sobrancelha); o sistema soma duração e valor.
- RF03 Ver os próximos dias com atendimento (dias fechados aparecem apagados).
- RF04 Ver **apenas horários onde a duração total cabe** (ex.: um procedimento de 2h não aparece às 17h se o expediente acaba às 18h).
- RF05 Informar nome e WhatsApp (+ observações) e confirmar.
- RF06 Receber tela de confirmação com resumo e botão "Avisar a Ana no WhatsApp".
- RF07 **Nunca** permitir dois agendamentos no mesmo horário (inclusive se duas clientes clicarem ao mesmo tempo).

**Ana**
- RF10 Login protegido.
- RF11 Agenda por dia (navegar ‹ ›, "Hoje", escolher data): mostra **horários marcados** (cliente, serviços, valor, observação, botão WhatsApp) e **intervalos livres**; total previsto do dia.
- RF12 Cancelar agendamento (libera o horário).
- RF13 Agendar manualmente em um intervalo livre (cliente que chamou no WhatsApp).
- RF14 Cadastrar/editar/excluir procedimentos: nome, descrição, preço, **duração (múltiplos de 15 min)**, foto.
- RF15 Definir expediente por dia da semana (várias faixas, ex.: manhã/tarde), intervalo de oferta (15/30/60 min), antecedência mínima, janela de dias à frente.
- RF16 Cadastrar folgas/feriados.

## 4. Regras de negócio
- Agenda dividida em blocos de **15 min**; cada procedimento ocupa N blocos consecutivos.
- Procedimentos com tempo variável (sobrancelha 15–30 min) → cadastrar o **tempo máximo** para não atrasar o próximo.
- Horário só é ofertado se todos os blocos estão livres e dentro do expediente.
- Não oferece horário no passado nem dentro da antecedência mínima.
- Cancelamento só pela Ana (cliente remarca via WhatsApp) — evita abuso sem login de cliente.

## 5. Requisitos não funcionais
- Foco em **celular** (vem do Instagram), carregamento rápido, sem instalar nada.
- **Custo zero** e sem mensalidade.
- LGPD básica: só coleta nome/WhatsApp; dados das clientes legíveis **somente pela Ana** (regras do Firestore); a agenda pública expõe apenas "bloco ocupado", sem nome.
- Manutenção simples: sem servidor próprio.

## 6. Arquitetura escolhida
Site **estático** (HTML/CSS/JS puro, sem build) + **Firebase** (Google) como banco e login.
- Hospedagem: Firebase Hosting (ou GitHub Pages / Cloudflare Pages).
- Banco: Cloud Firestore. Login: Firebase Authentication (e-mail/senha).
- Fotos: reduzidas no navegador (~700 px) e guardadas no próprio Firestore → **não precisa do Firebase Storage** (que exige plano pago).

## 7. Onde hospedar sem mensalidade
| Opção | Custo | Prós | Contras |
|---|---|---|---|
| **Firebase (Spark) — recomendado** | R$ 0, sem cartão | Hosting + banco + login no mesmo lugar, HTTPS, domínio `*.web.app` | Conta Google |
| GitHub Pages | R$ 0 | Muito simples para o site | Precisa do Firebase mesmo assim para o banco |
| Cloudflare Pages | R$ 0 | Rápido, domínio `*.pages.dev` | Idem |
| Supabase | R$ 0 | Banco SQL | Projeto pausa após 1 semana sem uso no plano grátis |

**Limites gratuitos do Firebase (Spark):** ~50 mil leituras e 20 mil gravações por dia, 1 GiB de banco, 10 GB de hospedagem. Uma agenda de salão usa uma fração mínima disso — na prática nunca será cobrado, e o plano Spark **não cobra nada** (apenas para de funcionar se estourar, nunca gera fatura).
Único custo opcional: domínio próprio (ex.: `.com.br`, ~R$ 40/ano). O `*.web.app` é grátis.

## 8. Riscos / limitações conhecidas
- Qualquer pessoa técnica poderia criar "blocos ocupados" falsos (vandalismo). Risco baixo para um salão; se acontecer, a Ana remove/ajusta e podemos adicionar proteção (Firebase App Check / Cloud Function).
- Sem lembrete automático por WhatsApp/SMS (exigiria serviço pago). Solução atual: botão que abre o WhatsApp já com a mensagem pronta.
- Sem pagamento online / sinal (pode virar fase 2 com Pix manual exibido na confirmação).

## 9. Fases futuras (opcional)
Link "Meus agendamentos", lembrete por e-mail, sinal via Pix, galeria de trabalhos, vários profissionais, domínio próprio.
