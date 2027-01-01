import { NEGOCIO } from "./config.js";
import { store, DEMO, carregarConfig, hhmmToMin, minToHhmm, arred, dataISO, brl, fmtDur, semearExemplos } from "./db.js";
import { $, esc, fotoHTML, agrupar, categoriaDe } from "./ui.js";
import { lerICS, reconhecerServicos } from "./ics.js";

const NOMES_DIA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const S = { aba: "agenda", data: dataISO(new Date()), config: null, servicos: [] };
if (DEMO) $("#demo").hidden = false;

const isoParaData = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
const somaDias = (iso, n) => { const d = isoParaData(iso); d.setDate(d.getDate() + n); return dataISO(d); };
const soNum = (t) => String(t || "").replace(/\D/g, "");
const whatsCliente = (fone) => { const n = soNum(fone); return n.length >= 10 ? `https://wa.me/${n.startsWith("55") ? n : "55" + n}` : null; };
function rotuloDia(iso) {
  const dif = Math.round((isoParaData(iso) - isoParaData(dataISO(new Date()))) / 864e5);
  return dif === 0 ? "Hoje" : dif === 1 ? "Amanhã" : dif === -1 ? "Ontem" : String(isoParaData(iso).getFullYear());
}

/* ------------------------------ Login ------------------------------ */
let avisoLogin = "";
function telaLogin(erro = avisoLogin, emailAnterior = "") {
  avisoLogin = "";
  $("#app").innerHTML = `
    <header class="hero" style="padding-bottom:30px">
      ${NEGOCIO.logo ? `<img class="logo" src="${esc(NEGOCIO.logo)}" alt="${esc(NEGOCIO.nome)}" style="width:180px">` : `<div class="mono">${esc(NEGOCIO.iniciais)}</div><h1 class="disp">${esc(NEGOCIO.nomeCurto)}</h1>`}
      <div class="cap" style="margin-top:14px">Painel</div>
    </header>
    <div class="wrap">
      <form class="card" id="form-login">
        <label class="campo" for="em" style="margin-top:0">E-mail</label><input type="email" id="em" autocomplete="username" required>
        <label class="campo" for="pw">Senha</label><input type="password" id="pw" autocomplete="current-password" required>
        <div class="msg-erro" id="erro-login"></div>
        <button class="btn bloco" type="submit" id="ok" style="margin-top:14px">Entrar</button>
      </form>
    </div>`;
  $("#erro-login").textContent = erro;
  if (emailAnterior) $("#em").value = emailAnterior;
  $("#form-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("#em").value.trim();
    $("#ok").disabled = true; $("#ok").textContent = "Entrando…";
    try { await store.login(email, $("#pw").value); }
    catch (err) {
      console.error(err);
      const m = err?.message || "";
      telaLogin(/confirm/i.test(m) ? "E-mail ainda não confirmado no Supabase (marque Auto Confirm)."
        : /fetch|network/i.test(m) ? "Sem conexão com o servidor. Tente de novo." : "E-mail ou senha incorretos.", email);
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
  const titulos = { agenda: "Sua agenda", servicos: "Seus serviços", horarios: "Seus horários" };
  $("#app").innerHTML = `
    <div class="adm-h"><div><div class="cap">Olá, ${esc(NEGOCIO.nomeCurto.split(" ")[0])}</div><div class="disp">${titulos[S.aba]}</div></div>
      <button class="avatar ${NEGOCIO.monograma ? "com-logo" : ""}" id="sair" title="Sair">${NEGOCIO.monograma ? `<img src="${esc(NEGOCIO.monograma)}" alt="">` : esc(NEGOCIO.nomeCurto.charAt(0))}</button></div>
    <nav class="tabs">${["agenda", "servicos", "horarios"].map((a) =>
      `<button class="tab ${S.aba === a ? "on" : ""}" data-a="${a}">${{ agenda: "Agenda", servicos: "Serviços", horarios: "Horários" }[a]}</button>`).join("")}</nav>
    <div class="wrap" id="conteudo"></div>`;
  document.querySelectorAll(".tab").forEach((b) => b.onclick = () => { S.aba = b.dataset.a; desenhar(); });
  $("#sair").onclick = () => { if (DEMO) location.href = "index.html"; else if (confirm("Sair do painel?")) store.logout(); };
  ({ agenda: abaAgenda, servicos: abaServicos, horarios: abaHorarios })[S.aba]();
}

/* ------------------------------ Agenda ------------------------------ */
async function abaAgenda() {
  const c = $("#conteudo");
  const t0 = isoParaData(S.data).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" }).replace(".", "").replace("-feira", "");
  const titulo = t0.charAt(0).toUpperCase() + t0.slice(1);
  c.innerHTML = `
    <div class="dnav"><button class="circulo" id="ant" aria-label="Dia anterior">‹</button>
      <div class="centro"><div class="disp">${titulo}</div><div class="cap" style="font-size:10px;margin-top:2px">${rotuloDia(S.data)} · trocar data</div>
        <input type="date" id="pular" value="${S.data}" aria-label="Escolher data"></div>
      <button class="circulo" id="prox" aria-label="Próximo dia">›</button></div>
    <div id="lista"><div class="vazio">Carregando…</div></div>
    ${S.data !== dataISO(new Date()) ? `<div style="text-align:center;margin-top:14px"><button class="link" id="hoje">Voltar para hoje</button></div>` : ""}
    <button class="btn sec bloco" id="importar" style="margin-top:22px">📥 Importar do calendário do iPhone</button>`;
  $("#importar").onclick = dialogoImportar;
  $("#ant").onclick = () => { S.data = somaDias(S.data, -1); abaAgenda(); };
  $("#prox").onclick = () => { S.data = somaDias(S.data, 1); abaAgenda(); };
  $("#hoje")?.addEventListener("click", () => { S.data = dataISO(new Date()); abaAgenda(); });
  $("#pular").onchange = (e) => { if (e.target.value) { S.data = e.target.value; abaAgenda(); } };

  let ags;
  try { ags = await store.listAgenda(S.data); }
  catch (e) { console.error(e); $("#lista").innerHTML = `<div class="vazio">Erro ao carregar a agenda. Atualize a página.</div>`; return; }

  const faixas = (S.config.horarios[isoParaData(S.data).getDay()] || []).map(([a, b]) => [hhmmToMin(a), hhmmToMin(b)]);
  const folga = S.config.diasFechados.includes(S.data);
  const fechado = folga || !faixas.length;
  const itens = ags.map((a) => ({ t: "ag", ini: a.inicio, fim: a.fim, a }));
  for (const [ini, fim] of fechado ? [] : faixas) {
    let cur = ini;
    for (const a of ags.filter((x) => x.fim > ini && x.inicio < fim)) {
      if (a.inicio > cur) itens.push({ t: "livre", ini: cur, fim: a.inicio });
      cur = Math.max(cur, a.fim);
    }
    if (cur < fim) itens.push({ t: "livre", ini: cur, fim });
  }
  itens.sort((p, q) => p.ini - q.ini || (p.t === "ag" ? -1 : 1));
  const livres = itens.filter((i) => i.t === "livre").reduce((s, i) => s + i.fim - i.ini, 0);
  const total = ags.reduce((s, a) => s + Number(a.total), 0);

  let html = `<div class="stats">
      <div class="stat"><b>${ags.length}</b><small>${ags.length === 1 ? "cliente" : "clientes"}</small></div>
      <div class="stat"><b>${brl(total).replace(",00", "")}</b><small>previsto</small></div>
      <div class="stat"><b>${livres ? fmtDur(livres) : "—"}</b><small>livres</small></div></div>`;
  if (fechado) html += `<div class="vazio" style="margin-bottom:12px">${folga ? "Dia marcado como folga." : "Sem expediente neste dia."}</div>`;
  if (itens.length) html += `<div class="tl">` + itens.map((it, i) => it.t === "livre"
    ? `<div class="h">${minToHhmm(it.ini)}</div><div class="livre"><span>Livre · ${minToHhmm(it.ini)} – ${minToHhmm(it.fim)}</span><button data-novo="${i}">+ Agendar</button></div>`
    : `<div class="h">${minToHhmm(it.ini)}</div><div class="ap"><b>${esc(it.a.nome)}</b>
        <small>${it.a.servicos.map(esc).join(" + ")} · ${brl(it.a.total)}</small>
        <small>${minToHhmm(it.a.inicio)} – ${minToHhmm(it.a.fim)}${it.a.origem === "manual" ? " · lançado por você" : it.a.origem === "importado" ? " · importado do calendário" : ""}</small>
        ${it.a.obs ? `<small>“${esc(it.a.obs)}”</small>` : ""}
        <div class="acts">${whatsCliente(it.a.fone) ? `<a href="${whatsCliente(it.a.fone)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
          <button class="canc" data-canc="${i}">Cancelar</button></div></div>`).join("") + `</div>`;
  else if (!fechado) html += `<div class="vazio">Nenhum horário neste dia.</div>`;
  $("#lista").innerHTML = html;

  $("#lista").querySelectorAll("[data-canc]").forEach((b) => b.onclick = async () => {
    const a = itens[b.dataset.canc].a;
    if (!confirm(`Cancelar o horário de ${a.nome} às ${minToHhmm(a.inicio)}?\nO horário volta a ficar livre no site.`)) return;
    try { await store.cancelar(a); abaAgenda(); } catch (e) { console.error(e); alert("Não foi possível cancelar. Tente de novo."); }
  });
  $("#lista").querySelectorAll("[data-novo]").forEach((b) => b.onclick = () => { const it = itens[b.dataset.novo]; dialogoManual(it.ini, it.fim); });
}

function abrirDialogo(html) {
  const f = document.createElement("div"); f.className = "dialog-fundo";
  f.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`;
  f.addEventListener("click", (e) => { if (e.target === f) f.remove(); });
  document.body.appendChild(f);
  return f;
}

function dialogoManual(ini, fim) {
  if (!S.servicos.length) return alert("Cadastre ao menos um serviço antes.");
  const f = abrirDialogo(`<h3>Agendar cliente</h3>
    <div class="dica">${isoParaData(S.data).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })} · livre das ${minToHhmm(ini)} às ${minToHhmm(fim)}</div>
    <label class="campo">Serviço(s)</label>
    ${S.servicos.map((s) => `<label class="opcao"><input type="checkbox" value="${s.id}"> ${esc(s.nome)} <small>${fmtDur(Number(s.duracao))}</small></label>`).join("")}
    <div class="row2"><div><label class="campo" for="mi">Início</label><input type="time" id="mi" step="900" value="${minToHhmm(ini)}"></div>
      <div><label class="campo" for="mv">Valor (R$)</label><input type="number" id="mv" min="0" step="0.01" inputmode="decimal"></div></div>
    <label class="campo" for="mn">Cliente</label><input type="text" id="mn" maxlength="80">
    <label class="campo" for="mf">WhatsApp</label><input type="tel" id="mf" maxlength="20" inputmode="tel">
    <div class="msg-erro" id="me"></div>
    <div class="rodape-d"><button class="btn sec" id="mc">Fechar</button><button class="btn" id="ms">Salvar</button></div>`);
  const cks = [...f.querySelectorAll("input[type=checkbox]")];
  const marcados = () => S.servicos.filter((s) => cks.find((c) => c.value === s.id).checked);
  cks.forEach((k) => k.onchange = () => { f.querySelector("#mv").value = marcados().reduce((a, s) => a + Number(s.preco), 0); });
  f.querySelector("#mc").onclick = () => f.remove();
  f.querySelector("#ms").onclick = async () => {
    const sel = marcados(), nome = f.querySelector("#mn").value.trim();
    const inicio = hhmmToMin(f.querySelector("#mi").value || "00:00"), dur = arred(sel.reduce((a, s) => a + Number(s.duracao), 0));
    if (!sel.length || !nome) { f.querySelector("#me").textContent = "Escolha o serviço e informe o nome."; return; }
    try {
      await store.agendar({ data: S.data, inicio, fim: inicio + dur, duracao: dur, servicos: sel.map((s) => s.nome), servicoIds: sel.map((s) => s.id),
        total: Number(f.querySelector("#mv").value || 0), nome, fone: f.querySelector("#mf").value.trim() || "-", obs: "", origem: "manual" });
      f.remove(); abaAgenda();
    } catch (e) { f.querySelector("#me").textContent = e.message === "ocupado" ? "Esse intervalo já está ocupado (a duração não cabe)." : "Erro ao salvar."; }
  };
}

/* ------------------------------ Importar calendário (.ics) ------------------------------ */
const FONE_RE = /(\+?55[\s-]?)?\(?\d{2}\)?[\s-]?9?\d{4}[\s-]?\d{4}/;
function montarImportacao(ev) {
  const servs = reconhecerServicos(ev.titulo, S.servicos);
  let nome = ev.titulo;
  for (const sv of servs) nome = nome.replace(new RegExp(sv.nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "");
  const fone = ((ev.titulo + " " + ev.notas).match(FONE_RE) || [""])[0];
  if (fone) nome = nome.replace(fone, "");
  // limpa sobras entre/ao redor dos serviços removidos: " e ", " com ", " + ", " - "...
  nome = nome.replace(/\s+(e|com|\+|&)(?=\s|$)/gi, " ").replace(/\s{2,}/g, " ")
    .replace(/^[\s\-–—|/+:,.]+|[\s\-–—|/+:,.(]+$/g, "").trim() || ev.titulo;
  return {
    ...ev, nome: nome.slice(0, 80),
    fone: fone ? fone.replace(/[^\d+]/g, "").slice(0, 20) : "-",
    servicos: servs.length ? servs.map((x) => x.nome) : ["Importado do calendário"],
    total: servs.reduce((t, x) => t + Number(x.preco), 0),
    obs: ev.notas.slice(0, 300),
  };
}
const fmtDiaCurto = (iso) => isoParaData(iso).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "");

function dialogoImportar() {
  const f = abrirDialogo(`<h3>Importar do iPhone</h3>
    <p class="dica">Escolha o arquivo <b>.ics</b> exportado do calendário. Você revisa a lista antes de importar.</p>
    <details class="card" style="margin-top:12px;font-size:13.5px"><summary style="cursor:pointer;font-weight:500">Como exportar o calendário do iPhone?</summary>
      <ol style="padding-left:18px;margin-top:8px;line-height:1.6">
        <li>No computador, entre em <b>icloud.com</b> → <b>Calendário</b>.</li>
        <li>Ao lado do calendário dos atendimentos, toque no ícone de <b>compartilhar</b> → marque <b>Calendário público</b> → <b>Copiar link</b>.</li>
        <li>Cole o link na barra do navegador, troque <b>webcal://</b> por <b>https://</b> e aperte Enter: o arquivo <b>.ics</b> é baixado.</li>
        <li>Volte ao iCloud e <b>desmarque “Calendário público”</b>.</li>
      </ol></details>
    <label class="opcao" style="border:0;margin-top:6px"><input type="checkbox" id="ip"> Incluir também horários passados (histórico)</label>
    <label class="btn bloco" for="if" style="cursor:pointer;margin-top:10px">📄 Escolher arquivo .ics</label>
    <input type="file" id="if" accept=".ics,text/calendar" hidden>
    <div class="msg-erro" id="ie"></div>
    <div class="rodape-d"><button class="btn sec" id="ic">Fechar</button></div>`);
  const q = (x) => f.querySelector(x);
  q("#ic").onclick = () => f.remove();
  q("#if").onchange = async (e) => {
    const arq = e.target.files[0]; if (!arq) return;
    let r;
    try { r = lerICS(await arq.text()); } catch (err) { console.error(err); q("#ie").textContent = "Não consegui ler esse arquivo. Confira se é um .ics."; return; }
    const hoje = dataISO(new Date());
    const lista = r.eventos.filter((ev) => q("#ip").checked || ev.data >= hoje).map(montarImportacao);
    if (!lista.length) { q("#ie").textContent = r.eventos.length ? "Nenhum horário futuro no arquivo. Marque “incluir passados” se quiser o histórico." : "Nenhum horário encontrado nesse arquivo."; return; }
    f.remove(); revisarImportacao(lista, r);
  };
}

function revisarImportacao(lista, r) {
  const ig = r.ignorados, avisos = [];
  if (ig.diaInteiro) avisos.push(`${ig.diaInteiro} de dia inteiro`);
  if (ig.repetidos) avisos.push(`${ig.repetidos} repetitivos`);
  if (ig.cancelados) avisos.push(`${ig.cancelados} cancelados`);
  if (ig.variosDias + ig.invalidos) avisos.push(`${ig.variosDias + ig.invalidos} em formato não suportado`);
  const f = abrirDialogo(`<h3>Revisar (${lista.length})</h3>
    <p class="dica">Confira os nomes (dá para corrigir aqui) e desmarque o que não for atendimento.${avisos.length ? `<br>Ignorados: ${avisos.join(", ")}.` : ""}</p>
    <div style="margin-top:10px">${lista.map((ev, i) => `
      <div class="opcao" style="align-items:flex-start">
        <input type="checkbox" data-i="${i}" checked style="margin-top:12px">
        <div style="flex:1;min-width:0">
          <div class="dica" style="margin:0 0 4px">${fmtDiaCurto(ev.data)} · ${minToHhmm(ev.inicio)}–${minToHhmm(ev.fim)}</div>
          <input type="text" data-n="${i}" value="${esc(ev.nome)}" maxlength="80" style="padding:9px 11px">
          <div class="dica" style="margin-top:4px">${esc(ev.servicos.join(" + "))}${ev.total ? " · " + brl(ev.total) : ""}${ev.fone !== "-" ? " · 📱 " + esc(ev.fone) : ""}</div>
        </div></div>`).join("")}</div>
    <div class="msg-erro" id="re"></div>
    <div class="rodape-d"><button class="btn sec" id="rc">Cancelar</button><button class="btn" id="ri">Importar ${lista.length}</button></div>`);
  const q = (x) => f.querySelector(x);
  const marcados = () => [...f.querySelectorAll("[data-i]")].filter((c) => c.checked).map((c) => Number(c.dataset.i));
  f.querySelectorAll("[data-i]").forEach((c) => c.onchange = () => { q("#ri").textContent = `Importar ${marcados().length}`; q("#ri").disabled = !marcados().length; });
  q("#rc").onclick = () => f.remove();
  q("#ri").onclick = async () => {
    const idx = marcados(); if (!idx.length) return;
    q("#ri").disabled = true; q("#rc").disabled = true;
    const res = { ok: 0, conflito: [], erro: [] };
    for (const [k, i] of idx.entries()) {
      const ev = { ...lista[i], nome: (f.querySelector(`[data-n="${i}"]`).value.trim() || lista[i].titulo).slice(0, 80) };
      q("#ri").textContent = `Importando ${k + 1} de ${idx.length}…`;
      try { await store.importar(ev); res.ok++; }
      catch (e) { (e.message === "ocupado" ? res.conflito : res.erro).push(`${fmtDiaCurto(ev.data)} ${minToHhmm(ev.inicio)} · ${ev.nome}`); if (e.message !== "ocupado") console.error(e); }
    }
    f.remove();
    const fim = abrirDialogo(`<h3>Importação concluída</h3>
      <div class="card" style="margin-top:12px">
        <div class="linha"><span>✓ Importados</span><b>${res.ok}</b></div>
        ${res.conflito.length ? `<div class="linha"><span>Já existiam / horário ocupado</span><b>${res.conflito.length}</b></div>` : ""}
        ${res.erro.length ? `<div class="linha" style="color:var(--erro)"><span>Com erro</span><b>${res.erro.length}</b></div>` : ""}
      </div>
      ${res.conflito.length || res.erro.length ? `<p class="dica" style="margin-top:10px">Não importados:<br>${[...res.conflito, ...res.erro].map(esc).join("<br>")}</p>` : ""}
      <div class="rodape-d"><button class="btn" id="fo">Ver agenda</button></div>`);
    fim.querySelector("#fo").onclick = () => { fim.remove(); abaAgenda(); };
  };
}

/* ------------------------------ Serviços ------------------------------ */
async function abaServicos() {
  try { S.servicos = await store.listServicos(); } catch (e) { console.error(e); }
  const c = $("#conteudo");
  const grupos = agrupar(S.servicos);
  c.innerHTML = `<button class="btn bloco" id="novo" style="margin:18px 0 4px">+ Novo procedimento</button>
    ${S.servicos.length ? [...grupos].map(([cat, lista]) => `<h2 class="sec disp">${esc(cat)} <small>${lista.length}</small></h2>` +
      lista.map((s) => `<div class="linha-serv">${fotoHTML(s)}
        <div class="t"><b style="font-weight:500">${esc(s.nome)}</b><br><small>${brl(s.preco)} · ${fmtDur(Number(s.duracao))}</small></div>
        <button class="btn sec peq" data-ed="${s.id}">Editar</button></div>`).join("")).join("")
    : `<div class="vazio" style="margin-top:14px">Nenhum serviço ainda.<br><br><button class="btn sec peq" id="ex">Carregar exemplos de cílios e sobrancelhas</button></div>`}`;
  $("#novo").onclick = () => dialogoServico();
  $("#ex")?.addEventListener("click", async (e) => { e.target.disabled = true; e.target.textContent = "Carregando…"; await semearExemplos(); abaServicos(); });
  c.querySelectorAll("[data-ed]").forEach((b) => b.onclick = () => dialogoServico(S.servicos.find((s) => s.id === b.dataset.ed)));
}

function redimensionar(file, max = 800) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url); res(cv.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = rej; img.src = url;
  });
}

function dialogoServico(s = {}) {
  let foto = s.foto || "";
  const cats = [...new Set(["Cílios", "Sobrancelhas", ...S.servicos.map(categoriaDe)])];
  const f = abrirDialogo(`<h3>${s.id ? "Editar" : "Novo"} procedimento</h3>
    <label class="campo" for="sc">Categoria</label>
    <input type="text" id="sc" list="cats" maxlength="40" value="${esc(s.id ? categoriaDe(s) : "")}" placeholder="Cílios, Sobrancelhas…">
    <datalist id="cats">${cats.map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
    <label class="campo" for="sn">Nome</label><input type="text" id="sn" maxlength="80" value="${esc(s.nome || "")}">
    <label class="campo" for="sd">Descrição curta</label><textarea id="sd" rows="2" maxlength="200">${esc(s.descricao || "")}</textarea>
    <div class="row2"><div><label class="campo" for="sp">Preço (R$)</label><input type="number" id="sp" min="0" step="0.01" inputmode="decimal" value="${s.preco ?? ""}"></div>
      <div><label class="campo" for="su">Duração (min)</label><input type="number" id="su" min="15" step="15" inputmode="numeric" value="${s.duracao ?? ""}"></div></div>
    <div class="dica">Use múltiplos de 15. Se varia (ex.: 15 a 30 min), coloque o tempo maior.</div>
    <label class="campo">Foto</label>
    <label class="btn sec bloco" for="sf" style="cursor:pointer">📷 ${foto ? "Trocar foto" : "Escolher foto"}</label>
    <input type="file" id="sf" accept="image/*" hidden>
    <div class="preview-foto" id="pv" style="${foto ? `background-image:url('${foto}')` : "display:none"}"></div>
    ${foto ? `<button class="link" id="rf">Remover foto</button>` : ""}
    <div class="msg-erro" id="se"></div>
    <div class="rodape-d">${s.id ? `<button class="btn perigo" id="sx" style="margin-right:auto">Excluir</button>` : ""}
      <button class="btn sec" id="sfe">Fechar</button><button class="btn" id="ss">Salvar</button></div>`);
  const q = (sel) => f.querySelector(sel);
  q("#sf").onchange = async (e) => {
    if (!e.target.files[0]) return;
    try { foto = await redimensionar(e.target.files[0]); q("#pv").style.cssText = `background-image:url('${foto}')`; }
    catch { q("#se").textContent = "Não consegui ler essa imagem. Tente outra (JPG ou PNG)."; }
  };
  q("#rf")?.addEventListener("click", () => { foto = ""; q("#pv").style.display = "none"; q("#rf").remove(); });
  q("#sfe").onclick = () => f.remove();
  q("#sx")?.addEventListener("click", async () => {
    if (!confirm(`Excluir "${s.nome}"?\nAgendamentos já feitos não são afetados.`)) return;
    try { await store.deleteServico(s.id); f.remove(); abaServicos(); } catch (e) { console.error(e); q("#se").textContent = "Erro ao excluir."; }
  });
  q("#ss").onclick = async () => {
    const nome = q("#sn").value.trim(), preco = Number(q("#sp").value), duracao = Number(q("#su").value);
    if (!nome || q("#sp").value === "" || !(preco >= 0) || !(duracao >= 15)) { q("#se").textContent = "Preencha nome, preço e duração (mínimo 15 min)."; return; }
    q("#ss").disabled = true; q("#ss").textContent = "Salvando…";
    try {
      await store.saveServico({ ...s, categoria: q("#sc").value.trim(), nome, descricao: q("#sd").value.trim(), preco, duracao: arred(duracao), foto });
      f.remove(); abaServicos();
    } catch (e) { console.error(e); q("#se").textContent = "Erro ao salvar. Se a foto for muito grande, tente outra."; q("#ss").disabled = false; q("#ss").textContent = "Salvar"; }
  };
}

/* ------------------------------ Horários ------------------------------ */
const linhaFaixa = ([a, b]) => `<div class="faixa"><input type="time" value="${a}" step="900" aria-label="Início"><span class="muted">até</span><input type="time" value="${b}" step="900" aria-label="Fim"><button title="Remover faixa" aria-label="Remover faixa">✕</button></div>`;

function abaHorarios() {
  const cfg = S.config;
  const c = $("#conteudo");
  const folgas = [...cfg.diasFechados];
  c.innerHTML = `<h2 class="sec disp">Expediente</h2>
    ${[1, 2, 3, 4, 5, 6, 0].map((i) => `<div class="dia-semana"><div class="cab"><b>${NOMES_DIA[i]}</b><button class="btn sec peq" data-add="${i}">+ faixa</button></div>
      <div id="fx${i}">${(cfg.horarios[i] || []).map(linhaFaixa).join("") || `<div class="dica">Fechado</div>`}</div></div>`).join("")}
    <h2 class="sec disp">Regras</h2>
    <div class="card"><div class="row2">
      <div><label class="campo" for="cp" style="margin-top:0">Horários a cada</label><select id="cp">${[15, 30, 60].map((v) => `<option value="${v}" ${cfg.passo === v ? "selected" : ""}>${v} min</option>`).join("")}</select></div>
      <div><label class="campo" for="ca" style="margin-top:0">Antecedência (horas)</label><input type="number" id="ca" min="0" value="${cfg.antecedenciaH}"></div></div>
      <label class="campo" for="cd">Agenda aberta até (dias à frente)</label><input type="number" id="cd" min="1" max="365" value="${cfg.diasAFrente}"></div>
    <h2 class="sec disp">Folgas e feriados</h2>
    <div class="card"><div style="display:flex;gap:8px"><input type="date" id="nf"><button class="btn sec" id="af">Adicionar</button></div>
      <div id="folgas" style="margin-top:10px"></div></div>
    <button class="btn bloco" id="salvar" style="margin-top:18px">Salvar horários</button><div class="salvo" id="ok"></div>`;

  const desenharFolgas = () => {
    const futuras = folgas.sort();
    $("#folgas").innerHTML = futuras.map((d) => `<span class="tag-folga">${d.split("-").reverse().join("/")} <button data-r="${d}" aria-label="Remover">✕</button></span>`).join("") || `<span class="dica">Nenhuma folga marcada.</span>`;
    $("#folgas").querySelectorAll("[data-r]").forEach((a) => a.onclick = () => { folgas.splice(folgas.indexOf(a.dataset.r), 1); desenharFolgas(); });
  };
  desenharFolgas();
  $("#af").onclick = () => { const v = $("#nf").value; if (v && !folgas.includes(v)) { folgas.push(v); desenharFolgas(); } };
  const ligarRemover = () => c.querySelectorAll(".faixa button").forEach((b) => b.onclick = () => b.parentElement.remove());
  c.querySelectorAll("[data-add]").forEach((b) => b.onclick = () => {
    const alvo = $("#fx" + b.dataset.add); alvo.querySelector(".dica")?.remove();
    alvo.insertAdjacentHTML("beforeend", linhaFaixa(["09:00", "18:00"])); ligarRemover();
  });
  ligarRemover();
  $("#salvar").onclick = async () => {
    const horarios = {};
    for (let i = 0; i < 7; i++)
      horarios[i] = [...$("#fx" + i).querySelectorAll(".faixa")].map((l) => [l.children[0].value, l.children[2].value]).filter(([a, b]) => a && b && a < b);
    const novo = { passo: Number($("#cp").value), antecedenciaH: Number($("#ca").value || 0), diasAFrente: Number($("#cd").value || 45), horarios, diasFechados: folgas };
    $("#salvar").disabled = true;
    try { await store.saveConfig(novo); S.config = novo; $("#ok").textContent = "✓ Horários salvos"; }
    catch (e) { console.error(e); $("#ok").textContent = "Erro ao salvar. Tente de novo."; }
    $("#salvar").disabled = false;
  };
}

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
    $("#app").innerHTML = `<div class="wrap" style="margin-top:40px"><div class="vazio">Erro de conexão com o banco. Atualize a página.</div></div>`;
  }
});
