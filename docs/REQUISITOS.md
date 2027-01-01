# Análise de requisitos — Agenda online · Anna Beatriz Lash Designer

## 1. Objetivo
Um link único (para o Instagram) onde a cliente vê os procedimentos de cílios e sobrancelhas, escolhe o que quer, vê **só os horários realmente livres** (considerando a duração de cada procedimento) e agenda sozinha. A Anna tem um painel privado para ver a agenda, gerenciar serviços e horários.

## 2. Usuários
| Perfil | Acesso | O que faz |
|---|---|---|
| Cliente | `index.html` (público, sem login) | Escolhe serviço(s), dia, horário, informa nome e WhatsApp |
| Anna (administradora) | `admin.html` (e-mail + senha) | Vê agenda, cancela, agenda manualmente, edita serviços/horários/folgas |

## 3. Requisitos funcionais

**Cliente**
- RF01 Ver lista de procedimentos com **foto, descrição, preço e duração**.
- RF02 Selecionar **um ou mais** procedimentos (ex.: cílios + sobrancelha); o sistema soma duração e valor.
- RF03 Ver os próximos dias com atendimento (dias fechados aparecem apagados).
- RF04 Ver **apenas horários onde a duração total cabe** (ex.: um procedimento de 2h não aparece às 17h se o expediente acaba às 18h).
- RF05 Informar nome e WhatsApp (+ observações) e confirmar.
- RF06 Receber tela de confirmação com resumo e botão "Avisar a Anna no WhatsApp".
- RF07 **Nunca** permitir dois agendamentos no mesmo horário (inclusive se duas clientes clicarem ao mesmo tempo).

**Anna**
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
- Cancelamento só pela Anna (cliente remarca via WhatsApp) — evita abuso sem login de cliente.

## 5. Requisitos não funcionais
- Foco em **celular** (vem do Instagram), carregamento rápido, sem instalar nada.
- **Custo zero** e sem mensalidade.
- LGPD básica: só coleta nome/WhatsApp; dados das clientes legíveis **somente pela Anna** (regras RLS do Supabase); a agenda pública expõe apenas "bloco ocupado", sem nome.
- Manutenção simples: sem servidor próprio.

## 6. Arquitetura escolhida
Site **estático** (HTML/CSS/JS puro, sem build).
- **GitHub:** guarda o código e o histórico de versões.
- **Vercel (plano Hobby):** hospeda o site e publica sozinha a cada versão enviada ao GitHub.
- **Supabase (plano Free):** banco PostgreSQL e login da Anna.
  - Regras de acesso (RLS): clientes só leem serviços e configuração; dados das clientes só a Anna vê.
  - Uma trava no banco impede dois agendamentos sobrepostos.
  - A função de agendar recalcula duração e valor no servidor.
- **Fotos:** reduzidas no navegador (~700 px) e salvas junto do serviço. Não precisa configurar armazenamento separado.

## 7. Custos e limites
| Serviço | Custo | Limite gratuito relevante |
|---|---|---|
| GitHub | R$ 0 | repositórios privados ilimitados |
| Vercel Hobby | R$ 0 | uso pessoal/pequeno; 100 GB de tráfego/mês |
| Supabase Free | R$ 0 | 500 MB de banco, 5 GB de tráfego/mês; **pausa após 7 dias sem uso** (mitigado por rotina automática no GitHub) |

Uma agenda de salão usa uma fração mínima disso. Único custo opcional: domínio próprio (~R$ 40/ano).
Observação: o plano Hobby da Vercel é voltado a uso não comercial. Para um site pequeno costuma ser tolerado. Se a Vercel exigir, as alternativas grátis são Netlify ou Cloudflare Pages, sem mudar nada no código.

## 8. Riscos / limitações conhecidas
- Qualquer pessoa técnica poderia criar agendamentos falsos em massa (vandalismo). O risco é baixo para um salão. Se acontecer, a Anna cancela no painel, e dá para adicionar limite por telefone ou captcha.
- Sem lembrete automático por WhatsApp/SMS (exigiria serviço pago). Solução atual: botão que abre o WhatsApp já com a mensagem pronta.
- Sem pagamento online / sinal (pode virar fase 2 com Pix manual exibido na confirmação).

## 9. Fases futuras (opcional)
Link "Meus agendamentos", lembrete por e-mail, sinal via Pix, galeria de trabalhos, vários profissionais, domínio próprio.
