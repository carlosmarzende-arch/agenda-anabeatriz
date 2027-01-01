import { NEGOCIO } from "./config.js";
import { store, DEMO, carregarConfig, gradeHorarios, minToHhmm, arred, dataISO, brl, fmtDur } from "./db.js";
import { $, esc, ICONE, fotoHTML, agrupar } from "./ui.js";
import { criarConversa } from "./conversa.js";

const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const estado = { servicos: [], config: null, sel: new Set(), filtro: null, data: null, hora: null };

if (DEMO) $("#demo").hidden = false;

const escolhidos = () => estado.servicos.filter((s) => estado.sel.has(s.id));
const duracaoTotal = () => arred(escolhidos().reduce((a, s) => a + Number(s.duracao), 0));
const valorTotal = () => escolhidos().reduce((a, s) => a + Number(s.preco), 0);
const nomesEscolhidos = () => escolhidos().map((s) => s.nome).join(" + ");
const isoParaData = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
const fmtDataLonga = (iso) => isoParaData(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const instagramArroba = () => "@" + (NEGOCIO.instagram || "").replace(/\/+$/, "").split("/").pop();
const linkWhats = (msg) => `https://wa.me/${NEGOCIO.whatsapp}${msg ? "?text=" + encodeURIComponent(msg) : ""}`;
const rolarTopo = () => window.scrollTo(0, 0);

function barra(mostrar, sub = "", principal = "", rotulo = "", habilitado = false, acao = null) {
  $("#barra").hidden = !mostrar;
  if (!mostrar) return;
  $("#bar-sub").textContent = sub;
  $("#bar-main").textContent = principal;
  const b = $("#avancar");
  b.textContent = rotulo; b.disabled = !habilitado; b.onclick = acao;
}
// Logo (se houver) ou monograma + nome
const marca = () => NEGOCIO.logo
  ? `<h1><img class="logo" src="${esc(NEGOCIO.logo)}" alt="${esc(NEGOCIO.nome)}" width="240" height="201"></h1>`
  : `<div class="mono">${esc(NEGOCIO.iniciais)}</div><h1 class="disp">${esc(NEGOCIO.nomeCurto)}</h1><div class="cap">${esc(NEGOCIO.profissao)}</div>`;
// Mensagem de ajuda já com o que a cliente escolheu até agora
function msgAjuda() {
  const ana = NEGOCIO.nomeCurto.split(" ")[0];
  const partes = [];
  if (estado.sel.size) partes.push(nomesEscolhidos());
  if (estado.data) partes.push(fmtDataLonga(estado.data) + (estado.hora != null ? ` às ${minToHhmm(estado.hora)}` : ""));
  return partes.length ? `Olá, ${ana}! Preciso de ajuda para agendar: ${partes.join(", ")}.` : `Olá, ${ana}! Vim pelo site da agenda e preciso de ajuda 💕`;
}
const rodape = () => (NEGOCIO.whatsapp ? `<div class="ajuda-wrap"><a class="ajuda" href="${esc(linkWhats(msgAjuda()))}" target="_blank" rel="noopener">${ICONE.whatsapp}<span><b>Precisa de ajuda?</b><small>Fale com a ${esc(NEGOCIO.nomeCurto.split(" ")[0])} no WhatsApp</small></span><i>→</i></a></div>` : "")
  + `<footer class="rodape">© ${new Date().getFullYear()} ${esc(NEGOCIO.nome)}</footer>`;
const passos = (n) => `<div class="steps">${["Serviço", "Horário", "Dados"].map((s, i) =>
  `<span class="${i <= n ? "on" : ""}"><b>${i + 1}</b>${s}</span>${i < 2 ? "<i></i>" : ""}`).join("")}</div>`;
const topo = (passo, titulo, voltar) => `
  <div class="top"><button class="circulo" id="voltar" aria-label="Voltar">←</button>
  <div><div class="cap">Passo ${passo} de 3</div><div class="disp">${titulo}</div></div></div>`;

/* ------------------------------ Passo 1: serviços ------------------------------ */
function telaServicos() {
  const hero = `
    <header class="hero">
      ${marca()}
      <p class="tag">${esc(NEGOCIO.frase)}</p>
      <div class="social">
        ${NEGOCIO.instagram ? `<a class="pill" href="${esc(NEGOCIO.instagram)}" target="_blank" rel="noopener">${ICONE.instagram} ${esc(instagramArroba())}</a>` : ""}
        ${NEGOCIO.whatsapp ? `<a class="pill" href="${linkWhats()}" target="_blank" rel="noopener">${ICONE.whatsapp} WhatsApp</a>` : ""}
      </div>
    </header>`;
  if (!estado.servicos.length) {
    $("#tela").innerHTML = hero + `<div class="wrap" style="margin-top:22px"><div class="vazio">Os procedimentos estão sendo cadastrados.<br>Enquanto isso, chame no WhatsApp 💛</div></div>` + rodape();
    barra(false); return;
  }
  const grupos = agrupar(estado.servicos);
  const cats = [...grupos.keys()];
  if (estado.filtro && !grupos.has(estado.filtro)) estado.filtro = null;
  const chips = cats.length > 1 ? `<div class="chips" role="tablist">
      <button class="chip ${!estado.filtro ? "on" : ""}" data-f="">Todos</button>
      ${cats.map((c) => `<button class="chip ${estado.filtro === c ? "on" : ""}" data-f="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : "";
  const secoes = cats.filter((c) => !estado.filtro || c === estado.filtro).map((c) => {
    const lista = grupos.get(c);
    return `<h2 class="sec disp">${esc(c)} <small>${lista.length} ${lista.length > 1 ? "procedimentos" : "procedimento"}</small></h2>` +
      lista.map((s) => `
        <button class="svc ${estado.sel.has(s.id) ? "sel" : ""}" data-id="${s.id}" aria-pressed="${estado.sel.has(s.id)}">
          ${fotoHTML(s)}
          <div class="t"><h3>${esc(s.nome)}</h3>${s.descricao ? `<p>${esc(s.descricao)}</p>` : ""}
            <div class="row"><span class="price">${brl(s.preco)}</span><span class="dur">${ICONE.relogio} ${fmtDur(Number(s.duracao))}</span></div></div>
          <span class="add" aria-hidden="true">${estado.sel.has(s.id) ? "✓" : "+"}</span>
        </button>`).join("");
  }).join("");
  $("#tela").innerHTML = hero + passos(0) + `<div class="wrap">${chips}${secoes}</div>` + rodape();

  document.querySelectorAll(".chip").forEach((c) => c.onclick = () => { estado.filtro = c.dataset.f || null; telaServicos(); });
  document.querySelectorAll(".svc").forEach((c) => c.onclick = () => {
    const id = c.dataset.id;
    estado.sel.has(id) ? estado.sel.delete(id) : estado.sel.add(id);
    estado.hora = null;
    const y = window.scrollY; telaServicos(); window.scrollTo(0, y);
  });
  const n = estado.sel.size;
  barra(true, n ? `${n} ${n > 1 ? "serviços" : "serviço"} · ${fmtDur(duracaoTotal())}` : "Toque para escolher",
    n ? brl(valorTotal()) : "Seus procedimentos", "Ver horários →", n > 0, () => { telaData(); rolarTopo(); });
}

/* --------------------------- Passo 2: dia e horário --------------------------- */
function proximosDias() {
  const out = [], hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  for (let i = 0; i <= estado.config.diasAFrente; i++) { const d = new Date(hoje); d.setDate(d.getDate() + i); out.push(d); }
  return out;
}
// Dia aberto e com pelo menos um início possível (ex.: hoje à noite já não tem)
const atendeNo = (d) => gradeHorarios({ data: dataISO(d), duracao: duracaoTotal(), config: estado.config, ocupados: [] }).length > 0;

function telaData() {
  const dias = proximosDias();
  if (!estado.data || !atendeNo(isoParaData(estado.data))) estado.data = dataISO(dias.find(atendeNo) || dias[0]);
  const mes = isoParaData(estado.data).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const primeiro = escolhidos()[0];
  $("#tela").innerHTML = topo(2, "Escolha o horário") + `
    <div class="wrap">
      <div class="resumo">${fotoHTML(primeiro)}<div style="flex:1;min-width:0"><b>${esc(nomesEscolhidos())}</b>
        <div class="muted" style="font-size:12.5px">Duração total ${fmtDur(duracaoTotal())} · ${brl(valorTotal())}</div></div></div>
      <div class="mes"><span class="disp">${mes.replace(" de ", " ")}</span>
        <span class="setas"><button id="esq" aria-label="Dias anteriores">‹</button><button id="dir" aria-label="Próximos dias">›</button></span></div>
      <div class="dias" id="dias">${dias.map((d) => {
        const iso = dataISO(d);
        return `<button class="dia ${atendeNo(d) ? "" : "off"} ${iso === estado.data ? "on" : ""}" data-d="${iso}" ${atendeNo(d) ? "" : "disabled"}>
          <small>${SEMANA[d.getDay()]}</small><b>${d.getDate()}</b><div class="pt"></div></button>`; }).join("")}</div>
      <div id="horas"></div>
    </div>` + rodape();
  $("#voltar").onclick = () => { telaServicos(); };
  const tira = $("#dias");
  $("#esq").onclick = () => tira.scrollBy({ left: -250, behavior: "smooth" });
  $("#dir").onclick = () => tira.scrollBy({ left: 250, behavior: "smooth" });
  document.querySelectorAll(".dia").forEach((el) => el.onclick = () => { estado.data = el.dataset.d; estado.hora = null; telaData(); });
  document.querySelector(".dia.on")?.scrollIntoView({ inline: "center", block: "nearest" });
  carregarHoras();
  atualizaBarraData();
}
function atualizaBarraData() {
  const ok = estado.hora != null;
  barra(true, ok ? maiuscula(fmtDataLonga(estado.data)) : "Escolha um horário",
    ok ? `${minToHhmm(estado.hora)} – ${minToHhmm(estado.hora + duracaoTotal())}` : fmtDur(duracaoTotal()),
    "Continuar →", ok, () => { telaDados(); rolarTopo(); });
}
async function carregarHoras() {
  const alvo = $("#horas");
  alvo.innerHTML = `<div class="vazio" style="margin-top:18px">Buscando horários…</div>`;
  let grade;
  try {
    const ocupados = await store.ocupados(estado.data);
    grade = gradeHorarios({ data: estado.data, duracao: duracaoTotal(), config: estado.config, ocupados });
  } catch (e) { console.error(e); alvo.innerHTML = `<div class="vazio" style="margin-top:18px">Não foi possível carregar os horários. Tente novamente.</div>`; return; }
  if (!grade.length) {
    alvo.innerHTML = `<div class="vazio" style="margin-top:18px">Não há mais horários neste dia. Escolha outro dia 💛</div>`; return;
  }
  if (!grade.some((h) => h.livre)) {
    alvo.innerHTML = `<div class="vazio" style="margin-top:18px">Este dia está completo para ${fmtDur(duracaoTotal())} de atendimento.<br>Que tal outro dia? 💛</div>`; return;
  }
  const periodos = [["☀ Manhã", (t) => t < 720], ["◐ Tarde", (t) => t >= 720 && t < 1080], ["☾ Noite", (t) => t >= 1080]];
  alvo.innerHTML = periodos.map(([nome, f]) => {
    const hs = grade.filter((h) => f(h.t));
    if (!hs.length) return "";
    return `<div class="per">${nome}</div><div class="horas">${hs.map((h) =>
      `<button class="hora ${h.t === estado.hora ? "on" : ""}" data-m="${h.t}" ${h.livre ? "" : "disabled aria-label='Ocupado'"}>${minToHhmm(h.t)}</button>`).join("")}</div>`;
  }).join("") + `<p class="nota">Mostramos só os horários em que o seu atendimento de ${fmtDur(duracaoTotal())} cabe inteiro.</p>`;
  alvo.querySelectorAll(".hora:not(:disabled)").forEach((el) => el.onclick = () => {
    estado.hora = Number(el.dataset.m);
    alvo.querySelectorAll(".hora").forEach((x) => x.classList.toggle("on", x === el));
    atualizaBarraData();
  });
}

/* ------------------------------ Passo 3: dados ------------------------------ */
function telaDados() {
  const salvo = JSON.parse(localStorage.getItem("abdd_cliente") || "{}");
  $("#tela").innerHTML = topo(3, "Seus dados") + `
    <div class="wrap">
      <div class="card" style="margin-top:12px">
        ${escolhidos().map((s) => `<div class="linha"><span>${esc(s.nome)}</span><span>${brl(s.preco)}</span></div>`).join("")}
        <div class="linha muted" style="font-size:13px"><span>${maiuscula(fmtDataLonga(estado.data))}</span><span>${minToHhmm(estado.hora)} – ${minToHhmm(estado.hora + duracaoTotal())}</span></div>
        <div class="linha total"><span>Total</span><span>${brl(valorTotal())}</span></div>
      </div>
      <form id="form" novalidate>
        <label class="campo" for="nome">Seu nome</label>
        <input type="text" id="nome" maxlength="80" autocomplete="name" placeholder="Como podemos te chamar?" value="${esc(salvo.nome || "")}">
        <label class="campo" for="fone">WhatsApp</label>
        <input type="tel" id="fone" maxlength="20" autocomplete="tel" inputmode="tel" placeholder="(62) 99999-9999" value="${esc(salvo.fone || "")}">
        <label class="campo" for="obs">Observações <span class="muted" style="font-weight:300">(opcional)</span></label>
        <textarea id="obs" rows="2" maxlength="300" placeholder="Alergias, primeira vez, referência de estilo…"></textarea>
        <div class="msg-erro" id="erro"></div>
      </form>
    </div>` + rodape();
  $("#voltar").onclick = () => { telaData(); };
  const valida = () => $("#nome").value.trim().length >= 2 && $("#fone").value.replace(/\D/g, "").length >= 10;
  const atualiza = () => barra(true, "Total", brl(valorTotal()), "Confirmar ✓", valida(), confirmar);
  ["#nome", "#fone"].forEach((s) => $(s).addEventListener("input", atualiza));
  $("#form").addEventListener("submit", (e) => { e.preventDefault(); if (valida()) confirmar(); });
  atualiza();
}
async function confirmar() {
  const b = $("#avancar"); b.disabled = true; b.textContent = "Reservando…";
  const nome = $("#nome").value.trim(), fone = $("#fone").value.trim(), obs = $("#obs").value.trim();
  const ag = {
    data: estado.data, inicio: estado.hora, fim: estado.hora + duracaoTotal(), duracao: duracaoTotal(),
    servicos: escolhidos().map((s) => s.nome), servicoIds: escolhidos().map((s) => s.id),
    total: valorTotal(), nome, fone, obs, origem: "site",
  };
  try {
    await store.agendar(ag);
    localStorage.setItem("abdd_cliente", JSON.stringify({ nome, fone }));
    telaSucesso(ag); rolarTopo();
  } catch (e) {
    console.error(e);
    if (e.message === "ocupado") {
      $("#erro").textContent = "Esse horário acabou de ser reservado por outra cliente. Vamos escolher outro 💛";
      estado.hora = null; setTimeout(() => { telaData(); rolarTopo(); }, 2200);
    } else if (e.message === "limite") {
      $("#erro").textContent = "Você já tem 3 horários marcados. Para agendar mais, fale com a Anna no WhatsApp 💛";
      b.disabled = false; b.textContent = "Confirmar ✓";
    } else {
      $("#erro").textContent = "Não foi possível reservar agora. Verifique sua internet e tente de novo.";
      b.disabled = false; b.textContent = "Confirmar ✓";
    }
  }
}

/* ------------------------------ Sucesso ------------------------------ */
function linkGoogleAgenda(ag) {
  const z = (m) => String(Math.floor(m / 60)).padStart(2, "0") + String(m % 60).padStart(2, "0") + "00";
  const d = ag.data.replace(/-/g, "");
  const p = new URLSearchParams({ action: "TEMPLATE", text: `${ag.servicos.join(" + ")} — ${NEGOCIO.nome}`,
    dates: `${d}T${z(ag.inicio)}/${d}T${z(ag.fim)}`, ctz: "America/Sao_Paulo", details: "Agendado pelo site.", location: NEGOCIO.endereco || "" });
  return "https://calendar.google.com/calendar/render?" + p;
}
function telaSucesso(ag) {
  barra(false);
  const msg = `Olá, Anna! Acabei de agendar pelo site 💛\n${ag.servicos.join(" + ")}\n📅 ${maiuscula(fmtDataLonga(ag.data))} às ${minToHhmm(ag.inicio)}\n👤 ${ag.nome}`;
  $("#tela").innerHTML = `
    <div class="wrap sucesso">
      <div class="check">✓</div>
      <div class="cap">Agendamento confirmado</div>
      <h2 class="disp" style="margin-top:8px">Te espero, ${esc(ag.nome.split(" ")[0])}!</h2>
      <div class="card">
        <div class="linha"><b style="font-weight:500">${ag.servicos.map(esc).join(" + ")}</b></div>
        <div class="linha muted"><span>${maiuscula(fmtDataLonga(ag.data))}</span><span>${minToHhmm(ag.inicio)} – ${minToHhmm(ag.fim)}</span></div>
        ${NEGOCIO.endereco ? `<div class="linha muted"><span>📍 ${esc(NEGOCIO.endereco)}</span></div>` : ""}
        <div class="linha total"><span>Valor</span><span>${brl(ag.total)}</span></div>
      </div>
      <div class="acoes">
        <a class="btn bloco" href="${linkWhats(msg)}" target="_blank" rel="noopener">${ICONE.whatsapp.replace("<svg", '<svg width="18" height="18"')} Avisar a Anna no WhatsApp</a>
        <a class="btn sec bloco" href="${linkGoogleAgenda(ag)}" target="_blank" rel="noopener">📅 Salvar na minha agenda</a>
      </div>
      <p class="dica" style="margin-top:16px">Precisa remarcar? É só chamar a Anna no WhatsApp.</p>
      <button class="link" id="novo" style="margin-top:6px">Fazer outro agendamento</button>
    </div>` + rodape();
  $("#novo").onclick = () => { estado.sel.clear(); estado.data = estado.hora = null; telaServicos(); rolarTopo(); };
}

/* ------------------------------ Início ------------------------------ */
// Se o banco não responder em 12 s (ex.: Supabase pausado ou fora do ar),
// mostra um aviso com o WhatsApp em vez de ficar "Carregando…" para sempre.
const comLimite = (promessa, ms) => Promise.race([promessa,
  new Promise((_, rej) => setTimeout(() => rej(new Error("tempo esgotado")), ms))]);

function telaIndisponivel() {
  barra(false);
  $("#tela").innerHTML = `<div class="hero">${marca()}</div>
    <div class="wrap" style="margin-top:22px"><div class="card" style="text-align:center">
      <p style="font-weight:500">A agenda online está temporariamente indisponível.</p>
      <p class="dica" style="margin:6px 0 16px">Você pode agendar direto com a Anna pelo WhatsApp 💛</p>
      ${NEGOCIO.whatsapp ? `<a class="btn bloco" href="${linkWhats("Olá, Anna! Gostaria de agendar um horário 💛")}" target="_blank" rel="noopener">${ICONE.whatsapp.replace("<svg", '<svg width="18" height="18"')} Agendar pelo WhatsApp</a>` : ""}
      <button class="link" id="tentar" style="margin-top:8px">Tentar de novo</button>
    </div></div>` + rodape();
  $("#tentar").onclick = iniciar;
}

// atualiza a mensagem do botão de ajuda na hora do toque (horário pode ter mudado)
document.addEventListener("click", (e) => { const a = e.target.closest?.(".ajuda"); if (a) a.href = linkWhats(msgAjuda()); }, true);
let conversa = null;
async function iniciar() {
  $("#tela").innerHTML = `<div class="hero">${marca()}</div><div class="wrap" style="margin-top:22px"><div class="vazio">Carregando…</div></div>`;
  try {
    [estado.config, estado.servicos] = await comLimite(Promise.all([carregarConfig(), store.listServicos()]), 12000);
    telaServicos();
    if (!conversa) conversa = criarConversa({
      obterDados: () => estado,
      escolher: (id) => { estado.sel.add(id); estado.hora = null; telaServicos(); },
      verHorarios: () => { telaData(); rolarTopo(); },
      whatsapp: () => linkWhats(msgAjuda()),
    });
  } catch (e) {
    console.error(e);
    telaIndisponivel();
  }
}
iniciar();
