// Leitor de arquivos de calendário (.ics) — iPhone/iCloud, Google, Outlook.
// Converte cada evento para data e minutos no horário de Brasília.
const FUSO = "America/Sao_Paulo";

function desdobrar(texto) {
  // linhas longas continuam na linha seguinte começando com espaço/tab
  return texto.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}
const desescapar = (v) => v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim();

function partesNoFuso(ms, fuso) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
function fusoValido(f) { try { new Intl.DateTimeFormat("en", { timeZone: f }); return true; } catch { return false; } }

// "hora de parede" num fuso -> instante (ms UTC)
function paredeParaUTC(y, mo, d, h, mi, fuso) {
  const palpite = Date.UTC(y, mo - 1, d, h, mi);
  const p = partesNoFuso(palpite, fuso);
  const [py, pm, pd] = p.data.split("-").map(Number);
  const desvio = Date.UTC(py, pm - 1, pd, Math.floor(p.min / 60), p.min % 60) - palpite;
  return palpite - desvio;
}

// Retorna { data:"AAAA-MM-DD", min } no horário de Brasília, ou { diaInteiro:true }
function lerData(params, valor) {
  if (/VALUE=DATE(?!-)/i.test(params) || /^\d{8}$/.test(valor)) return { diaInteiro: true };
  const m = valor.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z?)$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m.map((x, i) => (i && i < 7 ? Number(x) : x));
  let ms;
  if (z === "Z") ms = Date.UTC(y, mo - 1, d, h, mi);
  else {
    const tzid = (params.match(/TZID=("?)([^;:"]+)\1/i) || [])[2];
    ms = paredeParaUTC(y, mo, d, h, mi, tzid && fusoValido(tzid) ? tzid : FUSO);
  }
  return { ...partesNoFuso(ms, FUSO), ms };
}

function lerDuracao(v) {
  const m = (v || "").match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/);
  return m ? (Number(m[1] || 0) * 1440 + Number(m[2] || 0) * 60 + Number(m[3] || 0)) : 0;
}

export function lerICS(texto) {
  const eventos = [];
  let ev = null;
  for (const linha of desdobrar(texto)) {
    if (/^BEGIN:VEVENT/i.test(linha)) { ev = {}; continue; }
    if (/^END:VEVENT/i.test(linha)) { if (ev) eventos.push(ev); ev = null; continue; }
    if (!ev) continue;
    const i = linha.indexOf(":"); if (i < 0) continue;
    const [nome, ...params] = linha.slice(0, i).split(";");
    ev[nome.toUpperCase()] = { params: params.join(";"), valor: linha.slice(i + 1) };
  }

  const ignorados = { diaInteiro: 0, repetidos: 0, cancelados: 0, invalidos: 0, variosDias: 0 };
  const lista = [];
  for (const e of eventos) {
    if (/CANCELLED/i.test(e.STATUS?.valor || "")) { ignorados.cancelados++; continue; }
    if (e.RRULE) { ignorados.repetidos++; continue; }
    if (!e.DTSTART) { ignorados.invalidos++; continue; }
    const ini = lerData(e.DTSTART.params, e.DTSTART.valor);
    if (!ini) { ignorados.invalidos++; continue; }
    if (ini.diaInteiro) { ignorados.diaInteiro++; continue; }
    let dur = 60;
    if (e.DTEND) { const fim = lerData(e.DTEND.params, e.DTEND.valor); if (fim?.ms) dur = Math.round((fim.ms - ini.ms) / 60000); }
    else if (e.DURATION) dur = lerDuracao(e.DURATION.valor) || 60;
    if (dur <= 0 || ini.min + dur > 1440) { ignorados.variosDias++; continue; }
    lista.push({
      data: ini.data, inicio: ini.min, fim: ini.min + dur, duracao: dur,
      titulo: desescapar(e.SUMMARY?.valor || "Sem título"),
      notas: desescapar(e.DESCRIPTION?.valor || ""),
      uid: e.UID?.valor || "",
    });
  }
  lista.sort((a, b) => a.data.localeCompare(b.data) || a.inicio - b.inicio);
  return { eventos: lista, ignorados };
}

// Tenta reconhecer serviços cadastrados no título (sem acento, sem maiúscula)
const norm = (t) => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function reconhecerServicos(titulo, servicos) {
  const t = norm(titulo);
  return servicos.filter((s) => t.includes(norm(s.nome)));
}
