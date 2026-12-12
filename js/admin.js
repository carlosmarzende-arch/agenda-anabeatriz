import { NEGOCIO } from "./config.js";
import { store, DEMO, carregarConfig, horariosLivres, hhmmToMin, minToHhmm, arred, dataISO, brl, fmtDur, semearExemplos } from "./db.js";

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NOMES_DIA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const S = { aba: "agenda", data: dataISO(new Date()), config: null, servicos: [] };
if (DEMO) $("#demo").hidden = false;

const fmtLonga = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }); };
const somaDias = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); return dataISO(new Date(y, m - 1, d + n)); };
const soNum = (t) => t.replace(/\D/g, "");

/* ------------------------------ Login ------------------------------ */
let avisoLogin = "";
function telaLogin(erro = avisoLogin, emailAnterior = "") {
  avisoLogin = "";
  $("#app").innerHTML = `
    <form class="box" id="form-login" style="margin-top:28px">
      <h3>Entrar</h3>
      <label class="campo" for="em">E-mail</label><input type="email" id="em" autocomplete="username" required>
      <label class="campo" for="pw">Senha</label><input type="password" id="pw" autocomplete="current-password" required>
      <div class="msg-erro" id="erro-login"></div>
      <button class="btn" type="submit" id="ok" style="margin-top:14px;width:100%">Entrar</button>
    </form>`;
  $("#erro-login").textContent = erro;
  if (emailAnterior) $("#em").value = emailAnterior;
  // <form> + submit: o Enter funciona sozinho, sem interceptar o teclado
  $("#form-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("#em").value.trim();
    $("#ok").disabled = true; $("#ok").textContent = "Entrando…";
    try { await store.login(email, $("#pw").value); }
    catch (err) {
      console.error(err);
      const msg = /confirm/i.test(err?.message || "") ? "E-mail ainda não confirmado no Supabase (marque Auto Confirm)."
        : /fetch|network/i.test(err?.message || "") ? "Sem conexão com o servidor. Tente de novo."
        : "E-mail ou senha incorretos.";
      telaLogin(msg, email);
      $("#pw").focus();
    }
  });
}

/* ------------------------------ Estrutura ------------------------------ */
async function iniciar() {
  [S.config, S.servicos] = await Promise.all([carregarConfig(), store.listServicos()]);
  desenhar();
}
function desenhar() {
  $("#app").innerHTML = `
    <div class="tabs">
      ${["agenda", "servicos", "horarios"].map((a) => `<button class="tab ${S.aba === a ? "on" : ""}" data-a="${a}">${{ agenda: "📅 Agenda", servicos: "💅 Serviços", horarios: "⏰ Horários" }[a]}</button>`).join("")}
      <button class="tab" id="sair" style="margin-left:auto">Sair</button>
    </div><div id="conteudo"></div>`;
  document.querySelectorAll(".tab[data-a]").forEach((b) => b.onclick = () => { S.aba = b.dataset.a; desenhar(); });
  $("#sair").onclick = () => DEMO ? location.href = "index.html" : store.logout();
  ({ agenda: abaAgenda, servicos: abaServicos, horarios: abaHorarios })[S.aba]();
}

/* ------------------------------ Aba Agenda ------------------------------ */
async function abaAgenda() {
  const c = $("#conteudo");
  c.innerHTML = `
    <div class="navdia"><button id="ant">‹</button><h2>${fmtLonga(S.data)}</h2><button id="prox">›</button></div>
    <div style="display:flex;gap:8px;margin-bottom:14px"><input type="date" id="pular" value="${S.data}"><button class="btn sec peq" id="hoje">Hoje</button></div>
    <div id="lista"><div class="vazio">Carregando…</div></div>`;
  $("#ant").onclick = () => { S.data = somaDias(S.data, -1); abaAgenda(); };
  $("#prox").onclick = () => { S.data = somaDias(S.data, 1); abaAgenda(); };
  $("#hoje").onclick = () => { S.data = dataISO(new Date()); abaAgenda(); };
  $("#pular").onchange = (e) => { if (e.target.value) { S.data = e.target.value; abaAgenda(); } };

  const ags = await store.listAgenda(S.data);
  const [y, m, d] = S.data.split("-").map(Number);
  const faixas = (S.config.horarios[new Date(y, m - 1, d).getDay()] || []).map(([a, b]) => [hhmmToMin(a), hhmmToMin(b)]);
  const fechado = S.config.diasFechados.includes(S.data) || !faixas.length;
  let html = "";

  if (fechado) html += `<div class="vazio" style="margin-bottom:10px">Sem expediente neste dia${S.config.diasFechados.includes(S.data) ? " (dia marcado como folga)" : ""}.</div>`;

  // monta linha do tempo: agendamentos + intervalos livres dentro do expediente
  const itens = ags.map((a) => ({ t: "ag", ini: a.inicio, fim: a.fim, a }));
  for (const [ini, fim] of fechado ? [] : faixas) {
    let cur = ini;
    for (const a of ags.filter((x) => x.fim > ini && x.inicio < fim).sort((p, q) => p.inicio - q.inicio)) {
      if (a.inicio > cur) itens.push({ t: "livre", ini: cur, fim: a.inicio });
      cur = Math.max(cur, a.fim);
    }
    if (cur < fim) itens.push({ t: "livre", ini: cur, fim });
  }
  itens.sort((p, q) => p.ini - q.ini);

  html += itens.map((it, i) => it.t === "livre"
    ? `<div class="slot livre"><span class="h">${minToHhmm(it.ini)} – ${minToHhmm(it.fim)}</span><span>Livre (${fmtDur(it.fim - it.ini)})</span>
         <button class="btn peq sec" data-novo="${i}">+ Agendar</button></div>`
    : `<div class="slot ocup"><span class="h">${minToHhmm(it.ini)} – ${minToHhmm(it.fim)}</span>
         <div class="corpo"><b>${esc(it.a.nome)}</b><small>${it.a.servicos.map(esc).join(" + ")} · ${brl(it.a.total)}</small>
         ${it.a.obs ? `<small>📝 ${esc(it.a.obs)}</small>` : ""}${it.a.origem === "manual" ? `<small>(lançado pela Ana)</small>` : ""}
         <div class="acoes"><a class="btn peq sec" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/55${soNum(it.a.fone).replace(/^55/, "")}">WhatsApp</a>
         <button class="btn peq perigo" data-canc="${i}">Cancelar</button></div></div></div>`).join("");
  if (!itens.length && !fechado) html += `<div class="vazio">Nada por aqui.</div>`;
  $("#lista").innerHTML = html;

  const total = ags.reduce((s, a) => s + Number(a.total), 0);
  if (ags.length) $("#lista").insertAdjacentHTML("afterbegin", `<div class="box"><b>${ags.length}</b> atendimento(s) · previsão <b>${brl(total)}</b></div>`);

  $("#lista").querySelectorAll("[data-canc]").forEach((b) => b.onclick = async () => {
    const a = itens[b.dataset.canc].a;
    if (!confirm(`Cancelar o horário de ${a.nome} às ${minToHhmm(a.inicio)}? O horário volta a ficar livre.`)) return;
    await store.cancelar(a); abaAgenda();
  });
  $("#lista").querySelectorAll("[data-novo]").forEach((b) => b.onclick = () => {
    const it = itens[b.dataset.novo]; dialogoManual(it.ini, it.fim);
  });
}

function dialogoManual(ini, fim) {
  if (!S.servicos.length) return alert("Cadastre ao menos um serviço antes.");
  const f = document.createElement("div"); f.className = "dialog-fundo";
  f.innerHTML = `<div class="dialog"><h3>Agendar manualmente</h3><div class="dica">${fmtLonga(S.data)} · livre das ${minToHhmm(ini)} às ${minToHhmm(fim)}</div>
    <label class="campo">Serviço(s)</label>
    ${S.servicos.map((s) => `<label style="display:flex;gap:8px;padding:4px 0"><input type="checkbox" value="${s.id}"> ${esc(s.nome)} <small style="margin-left:auto;color:var(--suave)">${fmtDur(s.duracao)}</small></label>`).join("")}
    <div class="row2"><div><label class="campo">Início</label><input type="time" id="mi" step="900" value="${minToHhmm(ini)}"></div>
    <div><label class="campo">Valor (R$)</label><input type="number" id="mv" min="0" step="0.01"></div></div>
    <label class="campo">Cliente</label><input type="text" id="mn"><label class="campo">WhatsApp</label><input type="tel" id="mf">
    <div class="msg-erro" id="me"></div>
    <div class="rodape"><button class="btn sec peq" id="mc">Fechar</button><button class="btn peq" id="ms">Salvar</button></div></div>`;
  document.body.appendChild(f);
  const cks = [...f.querySelectorAll("input[type=checkbox]")];
  cks.forEach((k) => k.onchange = () => { $("#mv").value = S.servicos.filter((s) => cks.find((c) => c.value === s.id).checked).reduce((a, s) => a + Number(s.preco), 0); });
  $("#mc").onclick = () => f.remove();
  $("#ms").onclick = async () => {
    const esc_ = S.servicos.filter((s) => cks.find((c) => c.value === s.id).checked);
    const inicio = hhmmToMin($("#mi").value || "00:00"), dur = arred(esc_.reduce((a, s) => a + Number(s.duracao), 0));
    if (!esc_.length || !$("#mn").value.trim()) return ($("#me").textContent = "Escolha o serviço e informe o nome.");
    try {
      await store.agendar({ data: S.data, inicio, fim: inicio + dur, duracao: dur, servicos: esc_.map((s) => s.nome), servicoIds: esc_.map((s) => s.id),
        total: Number($("#mv").value || 0), nome: $("#mn").value.trim(), fone: $("#mf").value.trim() || "0000000000", obs: "", origem: "manual" });
      f.remove(); abaAgenda();
    } catch (e) { $("#me").textContent = e.message === "ocupado" ? "Esse intervalo já está ocupado (a duração não cabe)." : "Erro ao salvar."; }
  };
}

/* ------------------------------ Aba Serviços ------------------------------ */
async function abaServicos() {
  S.servicos = await store.listServicos();
  const c = $("#conteudo");
  c.innerHTML = `<button class="btn" id="novo" style="width:100%;margin-bottom:12px">+ Novo procedimento</button>
    ${S.servicos.length ? S.servicos.map((s) => `
      <div class="linha-serv"><div class="mini" style="${s.foto ? `background-image:url('${s.foto}')` : ""}">${s.foto ? "" : "✨"}</div>
        <div class="t"><b>${esc(s.nome)}</b><br><small>${brl(s.preco)} · ${fmtDur(s.duracao)}</small></div>
        <button class="btn sec peq" data-ed="${s.id}">Editar</button></div>`).join("")
      : `<div class="vazio">Nenhum serviço ainda.<br><br><button class="btn sec peq" id="ex">Carregar exemplos (cílios e sobrancelhas)</button></div>`}`;
  $("#novo").onclick = () => dialogoServico();
  $("#ex")?.addEventListener("click", async () => { await semearExemplos(); abaServicos(); });
  c.querySelectorAll("[data-ed]").forEach((b) => b.onclick = () => dialogoServico(S.servicos.find((s) => s.id === b.dataset.ed)));
}

function redimensionar(file, max = 700) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement("canvas"); cv.width = img.width * k; cv.height = img.height * k;
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url); res(cv.toDataURL("image/jpeg", 0.75));
    };
    img.onerror = rej; img.src = url;
  });
}

function dialogoServico(s = {}) {
  const f = document.createElement("div"); f.className = "dialog-fundo";
  let foto = s.foto || "";
  f.innerHTML = `<div class="dialog"><h3>${s.id ? "Editar" : "Novo"} procedimento</h3>
    <label class="campo">Nome</label><input type="text" id="sn" maxlength="80" value="${esc(s.nome || "")}">
    <label class="campo">Descrição</label><textarea id="sd" rows="2" maxlength="200">${esc(s.descricao || "")}</textarea>
    <div class="row2"><div><label class="campo">Preço (R$)</label><input type="number" id="sp" min="0" step="0.01" value="${s.preco ?? ""}"></div>
    <div><label class="campo">Duração (min)</label><input type="number" id="su" min="15" step="15" value="${s.duracao ?? ""}"></div></div>
    <div class="dica">Para sobrancelha de 15 a 30 min, use o tempo máximo (30) para não ficar apertado. Múltiplos de 15.</div>
    <label class="campo">Foto</label><input type="file" id="sf" accept="image/*">
    <div class="preview-foto" id="pv" style="${foto ? `background-image:url('${foto}')` : "display:none"}"></div>
    <div class="msg-erro" id="se"></div>
    <div class="rodape">${s.id ? `<button class="btn perigo peq" id="sx" style="margin-right:auto">Excluir</button>` : ""}
      <button class="btn sec peq" id="sc">Fechar</button><button class="btn peq" id="ss">Salvar</button></div></div>`;
  document.body.appendChild(f);
  $("#sf").onchange = async (e) => {
    if (!e.target.files[0]) return;
    foto = await redimensionar(e.target.files[0]);
    $("#pv").style.cssText = `background-image:url('${foto}')`;
  };
  $("#sc").onclick = () => f.remove();
  $("#sx")?.addEventListener("click", async () => {
    if (confirm(`Excluir "${s.nome}"? Agendamentos já feitos não são afetados.`)) { await store.deleteServico(s.id); f.remove(); abaServicos(); }
  });
  $("#ss").onclick = async () => {
    const nome = $("#sn").value.trim(), preco = Number($("#sp").value), duracao = Number($("#su").value);
    if (!nome || !(duracao >= 15) || !(preco >= 0) || $("#sp").value === "") return ($("#se").textContent = "Preencha nome, preço e duração (mínimo 15 min).");
    await store.saveServico({ ...s, nome, descricao: $("#sd").value.trim(), preco, duracao: arred(duracao), foto });
    f.remove(); abaServicos();
  };
}

/* ------------------------------ Aba Horários ------------------------------ */
function abaHorarios() {
  const cfg = S.config;
  const c = $("#conteudo");
  c.innerHTML = `<h3 style="margin-bottom:6px">Expediente semanal</h3>
    ${NOMES_DIA.map((n, i) => `<div class="box"><b>${n}</b> <button class="btn sec peq" data-add="${i}" style="float:right">+ faixa</button>
      <div id="fx${i}">${(cfg.horarios[i] || []).map((fx) => linhaFaixa(fx)).join("") || `<div class="dica">Fechado</div>`}</div></div>`).join("")}
    <div class="box"><div class="row2">
      <div><label class="campo">Oferecer horários a cada</label><select id="cp">${[15, 30, 60].map((v) => `<option value="${v}" ${cfg.passo === v ? "selected" : ""}>${v} min</option>`).join("")}</select></div>
      <div><label class="campo">Antecedência mínima (h)</label><input type="number" id="ca" min="0" value="${cfg.antecedenciaH}"></div></div>
      <label class="campo">Aceitar agendamentos até (dias à frente)</label><input type="number" id="cd" min="1" max="365" value="${cfg.diasAFrente}"></div>
    <div class="box"><b>Folgas / dias sem atendimento</b>
      <div style="display:flex;gap:8px;margin-top:8px"><input type="date" id="nf"><button class="btn sec peq" id="af">Adicionar</button></div>
      <div id="folgas" style="margin-top:8px"></div></div>
    <button class="btn" id="salvar" style="width:100%">Salvar horários</button><div class="dica" id="ok" style="text-align:center;margin-top:8px"></div>`;

  const folgas = [...cfg.diasFechados];
  const desenharFolgas = () => {
    $("#folgas").innerHTML = folgas.sort().map((d) => `<span class="dica" style="display:inline-block;background:var(--rosa-claro);padding:4px 10px;border-radius:99px;margin:2px">${d.split("-").reverse().join("/")} <a href="#" data-r="${d}" style="color:var(--erro)">✕</a></span>`).join("") || `<span class="dica">Nenhuma</span>`;
    $("#folgas").querySelectorAll("[data-r]").forEach((a) => a.onclick = (e) => { e.preventDefault(); folgas.splice(folgas.indexOf(a.dataset.r), 1); desenharFolgas(); });
  };
  desenharFolgas();
  $("#af").onclick = () => { const v = $("#nf").value; if (v && !folgas.includes(v)) { folgas.push(v); desenharFolgas(); } };

  c.querySelectorAll("[data-add]").forEach((b) => b.onclick = () => {
    const alvo = $("#fx" + b.dataset.add); alvo.querySelector(".dica")?.remove();
    alvo.insertAdjacentHTML("beforeend", linhaFaixa(["09:00", "18:00"])); ligarRemover();
  });
  const ligarRemover = () => c.querySelectorAll(".faixa button").forEach((b) => b.onclick = () => b.parentElement.remove());
  ligarRemover();

  $("#salvar").onclick = async () => {
    const horarios = {};
    for (let i = 0; i < 7; i++)
      horarios[i] = [...$("#fx" + i).querySelectorAll(".faixa")].map((l) => [l.children[0].value, l.children[1].value]).filter(([a, b]) => a && b && a < b);
    S.config = { passo: Number($("#cp").value), antecedenciaH: Number($("#ca").value || 0), diasAFrente: Number($("#cd").value || 45), horarios, diasFechados: folgas };
    await store.saveConfig(S.config);
    $("#ok").textContent = "✓ Salvo!";
  };
}
const linhaFaixa = ([a, b]) => `<div class="faixa"><input type="time" value="${a}"><span>até</span><input type="time" value="${b}"><button class="btn perigo peq" title="remover">✕</button></div>`;

/* ------------------------------ Início ------------------------------ */
store.onAuth(async (user) => {
  if (!user) return telaLogin();
  try {
    if (!(await store.souAdmin())) {
      avisoLogin = "Este e-mail não é o administrador. Confira o e-mail em supabase/schema.sql.";
      return store.logout();
    }
    await iniciar();
  } catch (e) {
    console.error(e);
    $("#app").innerHTML = `<div class="vazio">Erro de conexão com o banco. Atualize a página.</div>`;
  }
});
