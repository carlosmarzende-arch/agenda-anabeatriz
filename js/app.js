import { NEGOCIO } from "./config.js";
import { store, DEMO, carregarConfig, horariosLivres, minToHhmm, arred, dataISO, brl, fmtDur } from "./db.js";

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const estado = { passo: 0, servicos: [], config: null, sel: new Set(), data: null, hora: null, livres: [] };

$("#titulo-negocio").textContent = NEGOCIO.nome;
$("#sub").textContent = NEGOCIO.subtitulo;
$("#rodape").textContent = `© ${new Date().getFullYear()} ${NEGOCIO.nome}`;
if (DEMO) $("#demo").hidden = false;
document.title = `Agende seu horário · ${NEGOCIO.nome}`;

const escolhidos = () => estado.servicos.filter((s) => estado.sel.has(s.id));
const duracaoTotal = () => arred(escolhidos().reduce((a, s) => a + Number(s.duracao), 0));
const valorTotal = () => escolhidos().reduce((a, s) => a + Number(s.preco), 0);

function pintarPassos() {
  [...$("#passos").children].forEach((el, i) => el.classList.toggle("on", i <= estado.passo));
}
function barra(mostrar, texto, rotulo, habilitado, acao) {
  $("#barra").hidden = !mostrar;
  $("#resumo").innerHTML = texto || "";
  const b = $("#avancar");
  b.textContent = rotulo; b.disabled = !habilitado; b.onclick = acao;
}

/* ------------------------------ Passo 1: serviços ------------------------------ */
function telaServicos() {
  estado.passo = 0; pintarPassos();
  const t = $("#tela");
  if (!estado.servicos.length) {
    t.innerHTML = `<div class="vazio" style="margin-top:20px">Os serviços ainda estão sendo cadastrados. Volte em breve! 💖</div>`;
    barra(false); return;
  }
  t.innerHTML = `<h2 class="titulo">Escolha o(s) procedimento(s)</h2><div class="grid">` +
    estado.servicos.map((s) => `
      <div class="card ${estado.sel.has(s.id) ? "sel" : ""}" data-id="${s.id}">
        <div class="foto" style="${s.foto ? `background-image:url('${s.foto}')` : ""}">${s.foto ? "" : "✨"}</div>
        <div class="info"><h3>${esc(s.nome)}</h3><p>${esc(s.descricao)}</p>
          <div class="meta"><span class="preco">${brl(s.preco)}</span><span>⏱ ${fmtDur(s.duracao)}</span></div></div>
        <div class="check">✓</div>
      </div>`).join("") + `</div>`;
  t.querySelectorAll(".card").forEach((c) => c.onclick = () => {
    const id = c.dataset.id;
    estado.sel.has(id) ? estado.sel.delete(id) : estado.sel.add(id);
    estado.data = estado.hora = null;
    telaServicos();
  });
  const n = estado.sel.size;
  barra(true, n ? `<b>${n}</b> selecionado(s) · ${fmtDur(duracaoTotal())} · <b>${brl(valorTotal())}</b>` : "Selecione ao menos um serviço",
    "Escolher horário", n > 0, telaData);
}

/* --------------------------- Passo 2: dia e horário --------------------------- */
function proximosDias() {
  const out = [], hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  for (let i = 0; i <= estado.config.diasAFrente; i++) { const d = new Date(hoje); d.setDate(d.getDate() + i); out.push(d); }
  return out;
}
function diaAtende(d) {
  return (estado.config.horarios[d.getDay()] || []).length > 0 && !estado.config.diasFechados.includes(dataISO(d));
}
function telaData() {
  estado.passo = 1; pintarPassos();
  const dias = proximosDias();
  $("#tela").innerHTML = `
    <button class="link" id="voltar">← Trocar procedimentos</button>
    <div class="box"><b>${escolhidos().map((s) => esc(s.nome)).join(" + ")}</b><div class="dica">Duração total: ${fmtDur(duracaoTotal())}</div></div>
    <h2 class="titulo">Escolha o dia</h2>
    <div class="dias">${dias.map((d) => `
      <div class="dia ${diaAtende(d) ? "" : "off"} ${dataISO(d) === estado.data ? "sel" : ""}" data-d="${dataISO(d)}">
        <small>${SEMANA[d.getDay()]}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</small>
      </div>`).join("")}</div>
    <h2 class="titulo">Horários disponíveis</h2><div id="horas"></div>`;
  $("#voltar").onclick = telaServicos;
  document.querySelectorAll(".dia").forEach((el) => el.onclick = () => { estado.data = el.dataset.d; estado.hora = null; telaData(); });
  if (estado.data) carregarHoras(); else $("#horas").innerHTML = `<div class="vazio">Selecione um dia acima.</div>`;
  atualizaBarraData();
  document.querySelector(".dia.sel")?.scrollIntoView({ inline: "center", block: "nearest" });
}
function atualizaBarraData() {
  barra(true, estado.hora != null ? `<b>${fmtDataLonga(estado.data)}</b> às <b>${minToHhmm(estado.hora)}</b>` : "Escolha dia e horário",
    "Continuar", estado.hora != null, telaDados);
}
async function carregarHoras() {
  const alvo = $("#horas");
  alvo.innerHTML = `<div class="vazio">Carregando…</div>`;
  try {
    const ocupados = await store.ocupados(estado.data);
    estado.livres = horariosLivres({ data: estado.data, duracao: duracaoTotal(), config: estado.config, ocupados });
  } catch (e) { console.error(e); alvo.innerHTML = `<div class="vazio">Não foi possível carregar os horários. Tente novamente.</div>`; return; }
  if (!estado.livres.length) { alvo.innerHTML = `<div class="vazio">Sem horários livres neste dia para a duração escolhida. Tente outro dia 💕</div>`; return; }
  alvo.innerHTML = `<div class="horas">${estado.livres.map((m) => `<div class="hora ${m === estado.hora ? "sel" : ""}" data-m="${m}">${minToHhmm(m)}</div>`).join("")}</div>`;
  alvo.querySelectorAll(".hora").forEach((el) => el.onclick = () => {
    estado.hora = Number(el.dataset.m);
    alvo.querySelectorAll(".hora").forEach((x) => x.classList.toggle("sel", x === el));
    atualizaBarraData();
  });
}
function fmtDataLonga(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
}

/* ------------------------------ Passo 3: dados ------------------------------ */
function telaDados() {
  estado.passo = 2; pintarPassos();
  const salvo = JSON.parse(localStorage.getItem("abdd_cliente") || "{}");
  $("#tela").innerHTML = `
    <button class="link" id="voltar">← Trocar dia/horário</button>
    <h2 class="titulo">Seus dados</h2>
    <div class="box">
      ${escolhidos().map((s) => `<div class="lin"><span>${esc(s.nome)}</span><span>${brl(s.preco)}</span></div>`).join("")}
      <div class="lin tot"><span>${fmtDataLonga(estado.data)} · ${minToHhmm(estado.hora)} (${fmtDur(duracaoTotal())})</span><span>${brl(valorTotal())}</span></div>
    </div>
    <label class="campo">Seu nome</label><input type="text" id="nome" maxlength="80" autocomplete="name" value="${esc(salvo.nome || "")}">
    <label class="campo">WhatsApp (com DDD)</label><input type="tel" id="fone" maxlength="20" autocomplete="tel" placeholder="(11) 99999-9999" value="${esc(salvo.fone || "")}">
    <label class="campo">Observações (opcional)</label><textarea id="obs" rows="2" maxlength="300" placeholder="Ex.: alergia, primeira vez, fotos de referência…"></textarea>
    <div class="msg-erro" id="erro"></div>`;
  $("#voltar").onclick = telaData;
  const valida = () => $("#nome").value.trim().length >= 2 && $("#fone").value.replace(/\D/g, "").length >= 10;
  const atualiza = () => barra(true, `Falta pouco! 💕`, "Confirmar agendamento", valida(), confirmar);
  ["#nome", "#fone"].forEach((s) => $(s).oninput = atualiza);
  atualiza();
}
async function confirmar() {
  const b = $("#avancar"); b.disabled = true; b.textContent = "Agendando…";
  const nome = $("#nome").value.trim(), fone = $("#fone").value.trim(), obs = $("#obs").value.trim();
  const ag = {
    data: estado.data, inicio: estado.hora, fim: estado.hora + duracaoTotal(), duracao: duracaoTotal(),
    servicos: escolhidos().map((s) => s.nome), servicoIds: escolhidos().map((s) => s.id), total: valorTotal(), nome, fone, obs, origem: "site",
  };
  try {
    await store.agendar(ag);
    localStorage.setItem("abdd_cliente", JSON.stringify({ nome, fone }));
    telaSucesso(ag);
  } catch (e) {
    $("#erro").textContent = e.message === "ocupado"
      ? "Ops! Esse horário acabou de ser reservado por outra cliente. Escolha outro, por favor."
      : "Não foi possível agendar agora. Tente novamente.";
    if (e.message === "ocupado") { estado.hora = null; setTimeout(telaData, 2200); }
    else { b.disabled = false; b.textContent = "Confirmar agendamento"; }
  }
}

/* ------------------------------ Passo 4: sucesso ------------------------------ */
function telaSucesso(ag) {
  estado.passo = 3; pintarPassos(); barra(false);
  const msg = `Olá! Acabei de agendar pelo site:\n${ag.servicos.join(" + ")}\n📅 ${fmtDataLonga(ag.data)} às ${minToHhmm(ag.inicio)}\n👤 ${ag.nome}`;
  const wa = `https://wa.me/${NEGOCIO.whatsapp}?text=${encodeURIComponent(msg)}`;
  $("#tela").innerHTML = `
    <div class="sucesso"><div class="ic">🎉</div>
      <h2>Agendamento confirmado!</h2>
      <p style="margin:10px 0;color:var(--suave)">${esc(ag.nome)}, seu horário está reservado:</p>
      <div class="box" style="text-align:left">
        <div class="lin"><b>${ag.servicos.map(esc).join(" + ")}</b></div>
        <div class="lin"><span>📅 ${fmtDataLonga(ag.data)}</span><b>${minToHhmm(ag.inicio)} – ${minToHhmm(ag.fim)}</b></div>
        <div class="lin tot"><span>Valor</span><span>${brl(ag.total)}</span></div>
        ${NEGOCIO.endereco ? `<div class="lin"><span>📍 ${esc(NEGOCIO.endereco)}</span></div>` : ""}
      </div>
      <a class="btn" style="display:inline-block;text-decoration:none;margin-top:8px" href="${wa}" target="_blank" rel="noopener">Avisar a Ana no WhatsApp</a>
      <p class="dica" style="margin-top:14px">Precisa remarcar? Fale com a Ana pelo WhatsApp.</p>
      <button class="link" id="novo">Fazer outro agendamento</button></div>`;
  $("#novo").onclick = () => { estado.sel.clear(); estado.data = estado.hora = null; telaServicos(); };
}

/* ------------------------------ Início ------------------------------ */
(async () => {
  $("#tela").innerHTML = `<div class="vazio" style="margin-top:20px">Carregando…</div>`;
  try {
    [estado.config, estado.servicos] = await Promise.all([carregarConfig(), store.listServicos()]);
    telaServicos();
  } catch (e) {
    console.error(e);
    $("#tela").innerHTML = `<div class="vazio" style="margin-top:20px">Não foi possível carregar. Atualize a página.</div>`;
  }
})();
