// Conversinha estilo WhatsApp: apresenta os procedimentos, preços e horários
// e leva a cliente para o agendamento normal do site.
import { NEGOCIO } from "./config.js";
import { brl, fmtDur, hhmmToMin, minToHhmm } from "./db.js";
import { esc, fotoHTML, agrupar, ICONE } from "./ui.js";

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const EMOJI = { "Cílios": "👁", "Sobrancelhas": "✨", "Lábios": "💋" };
const agora = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// "terça a sábado: 08:00 às 18:00" a partir da configuração de horários
export function textoExpediente(config) {
  const fx = (d) => (config.horarios?.[d] || []).map(([a, b]) => `${minToHhmm(hhmmToMin(a))} às ${minToHhmm(hhmmToMin(b))}`).join(" e ");
  const ordem = [1, 2, 3, 4, 5, 6, 0], grupos = [];
  for (const d of ordem) {
    const t = fx(d), ult = grupos[grupos.length - 1];
    if (ult && ult.t === t) ult.dias.push(d); else grupos.push({ t, dias: [d] });
  }
  const nomeGrupo = (g) => g.dias.length === 1 ? DIAS[g.dias[0]] : g.dias.length === 2 ? `${DIAS[g.dias[0]]} e ${DIAS[g.dias[1]]}` : `${DIAS[g.dias[0]]} a ${DIAS[g.dias[g.dias.length - 1]]}`;
  const abertos = grupos.filter((g) => g.t), fechados = grupos.filter((g) => !g.t).flatMap((g) => g.dias);
  const linhas = abertos.map((g) => `<b>${nomeGrupo(g).replace(/^./, (c) => c.toUpperCase())}</b>: ${g.t}`);
  if (fechados.length) linhas.push(`<b>Folga</b>: ${fechados.map((d) => DIAS[d]).join(" e ")}`);
  return linhas.join("<br>");
}

export function criarConversa({ obterDados, escolher, verHorarios, whatsapp }) {
  const nome = NEGOCIO.nomeCurto.split(" ")[0];
  document.body.insertAdjacentHTML("beforeend", `
    <button class="conv-abrir" id="conv-abrir" aria-label="Abrir conversa"><span class="conv-balao" id="conv-balao">Oi! Posso te ajudar? 💕</span><span class="conv-ic">💬</span></button>
    <div class="conv-fundo" id="conv" hidden>
      <section class="conv" role="dialog" aria-modal="true" aria-label="Conversa">
        <header class="conv-topo">
          <span class="conv-av"><img src="${esc(NEGOCIO.monograma)}" alt=""></span>
          <div><b>${esc(NEGOCIO.nomeCurto)}</b><small>● online · responde na hora</small></div>
          <a class="conv-x conv-wa" id="conv-wa" href="#" target="_blank" rel="noopener" aria-label="Ajuda no WhatsApp" title="Ajuda no WhatsApp">${ICONE.whatsapp}</a>
          <button class="conv-x" id="conv-fechar" aria-label="Fechar">✕</button>
        </header>
        <div class="conv-msgs" id="conv-msgs" aria-live="polite"></div>
        <div class="conv-ops" id="conv-ops"></div>
      </section>
    </div>`);
  const $c = (s) => document.getElementById(s);
  const msgs = $c("conv-msgs"), ops = $c("conv-ops");
  let iniciou = false, ocupado = false;

  const rolar = () => { msgs.scrollTop = msgs.scrollHeight; };
  const bolha = (html, quem = "ela") => { msgs.insertAdjacentHTML("beforeend", `<div class="cb ${quem}">${html}<small>${agora()}${quem === "cli" ? " ✓✓" : ""}</small></div>`); rolar(); };
  async function fala(...partes) {
    for (const p of partes) {
      msgs.insertAdjacentHTML("beforeend", `<div class="cb ela digitando"><i></i><i></i><i></i></div>`); rolar();
      await espera(Math.min(900, 350 + p.replace(/<[^>]+>/g, "").length * 6));
      msgs.querySelector(".digitando")?.remove(); bolha(p);
    }
  }
  // botões de resposta: [{t: "texto", f: acao, cls}]
  function opcoes(lista) {
    ops.innerHTML = lista.map((o, i) => `<button class="cop ${o.cls || ""}" data-i="${i}">${o.t}</button>`).join("");
    ops.querySelectorAll(".cop").forEach((b) => b.onclick = async () => {
      if (ocupado) return; ocupado = true;
      const o = lista[b.dataset.i]; ops.innerHTML = "";
      if (!o.semEco) bolha(esc(o.eco || b.textContent.trim()), "cli");
      try { await o.f(); } finally { ocupado = false; }
    });
    rolar();
  }

  const menu = (perguntar = true) => async () => {
    if (perguntar) await fala("Posso te ajudar com mais alguma coisa?");
    opcoes([
      { t: "💅 Procedimentos e preços", f: categorias },
      { t: "🕐 Dias e horários", f: horarios },
      { t: "📅 Como agendar", f: comoAgendar },
      ...(NEGOCIO.endereco ? [{ t: "📍 Onde fica", f: async () => { await fala(`Fica em: <b>${esc(NEGOCIO.endereco)}</b>`); menu()(); } }] : []),
      { t: `💬 Falar com a ${esc(nome)}`, f: falar },
    ]);
  };

  async function categorias() {
    const grupos = agrupar(obterDados().servicos);
    if (!grupos.size) { await fala("Os procedimentos ainda estão sendo cadastrados. Chama no WhatsApp que eu te passo tudo 💛"); return menu()(); }
    await fala("Tenho esses tipos de procedimento. Qual te interessa?");
    opcoes([...[...grupos].map(([c, l]) => ({ t: `${EMOJI[c] || "•"} ${esc(c)} <small>${l.length}</small>`, eco: c, f: () => listar(c) })),
      { t: "← Voltar", cls: "sec", f: menu(false), semEco: true }]);
  }

  async function listar(cat) {
    const lista = agrupar(obterDados().servicos).get(cat) || [];
    await fala(`Esses são os de <b>${esc(cat)}</b>. Toque em um para ver os detalhes 😊`);
    ops.innerHTML = lista.map((s, i) => `<button class="cop svc-c" data-s="${i}">${fotoHTML(s)}<span><b>${esc(s.nome)}</b><em>${fmtDur(Number(s.duracao))}</em></span><strong>${brl(s.preco)}</strong></button>`).join("")
      + `<button class="cop sec" data-v>← Outras categorias</button>`;
    ops.querySelectorAll("[data-s]").forEach((b) => b.onclick = () => { if (ocupado) return; ops.innerHTML = ""; bolha(esc(lista[b.dataset.s].nome), "cli"); detalhe(lista[b.dataset.s], cat); });
    ops.querySelector("[data-v]").onclick = () => { ops.innerHTML = ""; categorias(); };
    rolar();
  }

  async function detalhe(s, cat) {
    ocupado = true;
    await fala(`<div class="cdet">${fotoHTML(s)}<div><b>${esc(s.nome)}</b>${s.descricao ? `<p>${esc(s.descricao)}</p>` : ""}<div class="cdet-l"><span>⏱ ${fmtDur(Number(s.duracao))}</span><span>${brl(s.preco)}</span></div></div></div>`);
    ocupado = false;
    opcoes([
      { t: "✨ Quero esse", cls: "pri", f: async () => { escolher(s.id); await fala(`Anotado! ✓ <b>${esc(s.nome)}</b>`, "Quer ver os horários livres ou escolher mais algum procedimento junto?"); depoisDeEscolher(); } },
      { t: `← Outros de ${esc(cat)}`, cls: "sec", f: () => listar(cat), semEco: true },
      { t: "Início", cls: "sec", f: menu(false), semEco: true },
    ]);
  }

  function depoisDeEscolher() {
    opcoes([
      { t: "📅 Ver horários livres", cls: "pri", f: async () => { await fala("Vou te mostrar a agenda! É só escolher o dia e o horário 💕"); await espera(500); fechar(); verHorarios(); } },
      { t: "+ Outro procedimento", f: categorias },
    ]);
  }

  async function horarios() {
    const { config } = obterDados();
    await fala(`A ${esc(nome)} atende:<br>${textoExpediente(config)}`,
      `Dá pra marcar com até <b>${config.diasAFrente} dias</b> de antecedência${config.antecedenciaH ? ` e pelo menos <b>${config.antecedenciaH}h</b> antes` : ""}. Os horários livres aparecem certinho na agenda 😉`);
    menu()();
  }

  async function comoAgendar() {
    await fala("É bem rapidinho, pelo próprio site:",
      "1️⃣ Escolha o procedimento (pode ser mais de um)<br>2️⃣ Escolha o dia e um horário livre<br>3️⃣ Coloque seu nome e WhatsApp — pronto! ✅",
      `O horário fica reservado na hora e a ${esc(nome)} já recebe na agenda dela.`);
    opcoes([
      { t: "💅 Ver procedimentos", cls: "pri", f: categorias },
      { t: "Começar agora", f: async () => { fechar(); } },
      { t: "← Voltar", cls: "sec", f: menu(false), semEco: true },
    ]);
  }

  async function falar() {
    await fala(`Claro! Toque abaixo pra falar direto com a ${esc(nome)} no WhatsApp 💬`);
    ops.innerHTML = `<a class="cop pri" href="${whatsapp()}" target="_blank" rel="noopener">💬 Abrir WhatsApp</a><button class="cop sec" data-v>← Voltar</button>`;
    ops.querySelector("[data-v]").onclick = () => { ops.innerHTML = ""; menu(false)(); };
  }

  async function abrir() {
    $c("conv-wa").href = whatsapp();
    $c("conv").hidden = false; $c("conv-balao").hidden = true; document.body.classList.add("conv-aberta");
    if (iniciou) return rolar();
    iniciou = true; ocupado = true;
    await fala(`Oi! 💕 Eu sou a assistente da <b>${esc(NEGOCIO.nomeCurto)}</b>.`, "Como posso te ajudar?");
    ocupado = false; menu(false)();
  }
  function fechar() { $c("conv").hidden = true; document.body.classList.remove("conv-aberta"); }

  $c("conv-abrir").onclick = abrir;
  $c("conv-fechar").onclick = fechar;
  $c("conv").onclick = (e) => { if (e.target.id === "conv") fechar(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$c("conv").hidden) fechar(); });
  // balãozinho de "Oi!" some sozinho depois de um tempo
  setTimeout(() => $c("conv-balao")?.classList.add("some"), 9000);
  return { mostrar: (v) => { $c("conv-abrir").hidden = !v; } };
}
