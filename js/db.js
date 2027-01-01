// Camada de dados: Supabase (produção) ou localStorage (demonstração).
import { supabaseConfig, PADRAO, SERVICOS_EXEMPLO } from "./config.js";

export const DEMO = !supabaseConfig?.url || !supabaseConfig?.chave;
const UNIDADE = 15; // minutos — menor bloco de agenda

export const hhmmToMin = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
export const minToHhmm = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
export const arred = (min) => Math.ceil(min / UNIDADE) * UNIDADE;
export const dataISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmtDur = (min) => { const h = Math.floor(min / 60), m = min % 60; return (h ? h + "h" : "") + (m ? (h ? String(m).padStart(2, "0") : m + " min") : ""); };

function unidades(inicio, fim) { const r = []; for (let m = inicio; m < fim; m += UNIDADE) r.push(m); return r; }

/* ---------------- Cálculo de horários (comum aos dois modos) -------------- */
// Devolve todos os inícios possíveis do dia, marcando quais estão livres.
export function gradeHorarios({ data, duracao, config, ocupados }) {
  const dur = arred(duracao);
  if (config.diasFechados?.includes(data)) return [];
  const [y, mo, d] = data.split("-").map(Number);
  const faixas = config.horarios?.[new Date(y, mo - 1, d).getDay()] || [];
  const minimo = Date.now() + (config.antecedenciaH ?? 0) * 3600e3;
  const busy = new Set(ocupados);
  const out = [];
  for (const [ini, fim] of faixas) {
    const a = hhmmToMin(ini), b = hhmmToMin(fim);
    for (let t = a; t + dur <= b; t += config.passo || 30) {
      if (new Date(y, mo - 1, d, 0, t).getTime() < minimo) continue;
      out.push({ t, livre: unidades(t, t + dur).every((u) => !busy.has(u)) });
    }
  }
  return out;
}
export const horariosLivres = (args) => gradeHorarios(args).filter((h) => h.livre).map((h) => h.t);

/* ============================ MODO DEMONSTRAÇÃO ============================ */
const L = {
  get(k, def) { try { return JSON.parse(localStorage.getItem("abdd_" + k)) ?? def; } catch { return def; } },
  set(k, v) { localStorage.setItem("abdd_" + k, JSON.stringify(v)); },
};
const uid = () => Math.random().toString(36).slice(2, 10);

const demo = {
  async getConfig() { return L.get("config", PADRAO); },
  async saveConfig(c) { L.set("config", c); },
  async listServicos() { return L.get("servicos", []).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)); },
  async saveServico(s) {
    const all = L.get("servicos", []);
    if (!s.id) { s.id = uid(); s.ordem = Date.now(); all.push(s); }
    else all[all.findIndex((x) => x.id === s.id)] = s;
    L.set("servicos", all);
  },
  async deleteServico(id) { L.set("servicos", L.get("servicos", []).filter((s) => s.id !== id)); },
  async ocupados(data) {
    return L.get("ags", []).filter((a) => a.data === data).flatMap((a) => unidades(a.inicio, a.fim));
  },
  async agendar(a) {
    const ags = L.get("ags", []);
    if (ags.some((x) => x.data === a.data && x.inicio < a.fim && a.inicio < x.fim)) throw new Error("ocupado");
    const { servicoIds, ...resto } = a;
    ags.push({ ...resto, id: uid(), criadoEm: Date.now() }); L.set("ags", ags);
  },
  async listAgenda(data) { return L.get("ags", []).filter((a) => a.data === data).sort((a, b) => a.inicio - b.inicio); },
  async cancelar(a) { L.set("ags", L.get("ags", []).filter((x) => x.id !== a.id)); },
  async importar(a) {
    const ags = L.get("ags", []);
    if (ags.some((x) => x.data === a.data && x.inicio < a.fim && a.inicio < x.fim)) throw new Error("ocupado");
    ags.push({ ...a, id: uid(), criadoEm: Date.now() }); L.set("ags", ags);
  },
  async login() { return true; }, async logout() {}, async souAdmin() { return true; },
  onAuth(cb) { cb({ email: "demo" }); },
};

/* ================================ SUPABASE ================================ */
async function criarSupabase() {
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm");
  const sb = createClient(supabaseConfig.url, supabaseConfig.chave);
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const lerValor = async () => ok(await sb.from("config").select("valor").eq("id", 1).maybeSingle())?.valor || null;

  return {
    async getConfig() { return (await lerValor()) || PADRAO; },
    async saveConfig(c) {
      // preserva as categorias guardadas aqui (a tela de Horários não as conhece)
      const valor = { ...c };
      if (!("categorias" in valor)) { const atual = await lerValor(); if (atual?.categorias) valor.categorias = atual.categorias; }
      ok(await sb.from("config").upsert({ id: 1, valor }));
    },
    async listServicos() {
      const [lista, valor] = await Promise.all([
        sb.from("servicos").select("*").order("ordem").then(ok), lerValor(),
      ]);
      const mapa = valor?.categorias || {};
      return lista.map((s) => (!s.categoria && mapa[s.id] ? { ...s, categoria: mapa[s.id] } : s));
    },
    async saveServico(s) {
      const { id, nome, descricao, preco, duracao, foto, categoria } = s;
      const dados = { nome, descricao: descricao || "", preco, duracao, foto: foto || "", categoria: categoria || "" };
      const gravar = (d) => (id ? sb.from("servicos").update(d).eq("id", id) : sb.from("servicos").insert(d)).select("id");
      let r = await gravar(dados), semColuna = false;
      // Banco sem a coluna "categoria": grava o serviço sem ela e guarda a
      // categoria nas configurações (tabela config), que já existe.
      if (r.error && /categoria/i.test(r.error.message)) { semColuna = true; const { categoria: _c, ...sem } = dados; r = await gravar(sem); }
      const salvo = ok(r);
      if (semColuna) {
        const idFinal = id || salvo?.[0]?.id;
        if (!idFinal) return;
        const atual = (await lerValor()) || PADRAO;
        const categorias = { ...(atual.categorias || {}) };
        if (categoria) categorias[idFinal] = categoria; else delete categorias[idFinal];
        ok(await sb.from("config").upsert({ id: 1, valor: { ...atual, categorias } }));
      }
    },
    async deleteServico(id) { ok(await sb.from("servicos").delete().eq("id", id)); },
    async ocupados(data) {
      // função do banco que devolve só início/fim (sem nome nem telefone das clientes)
      const r = ok(await sb.rpc("horarios_ocupados", { p_data: data }));
      return r.flatMap((x) => unidades(x.inicio, x.fim));
    },
    async agendar(a) {
      // O banco recalcula duração e valor a partir dos serviços e recusa
      // qualquer sobreposição de horário (mesmo com duas clientes ao mesmo tempo).
      const { data, error } = await sb.rpc("agendar", {
        p_data: a.data, p_inicio: a.inicio, p_servicos: a.servicoIds,
        p_nome: a.nome, p_fone: a.fone, p_obs: a.obs || "",
        p_total: a.origem === "manual" ? a.total : null,
      });
      if (error) throw new Error(/ocupado/i.test(error.message) ? "ocupado" : /limite/i.test(error.message) ? "limite" : error.message);
      return data;
    },
    async listAgenda(data) { return ok(await sb.from("agendamentos").select("*").eq("data", data).order("inicio")); },
    async cancelar(a) { ok(await sb.from("agendamentos").delete().eq("id", a.id)); },
    // Importação do calendário (só a Anna): grava direto, com a duração do evento.
    // A trava do banco continua valendo: horário sobreposto é recusado.
    async importar(a) {
      const { error } = await sb.from("agendamentos").insert({
        data: a.data, inicio: a.inicio, fim: a.fim, duracao: a.duracao, servicos: a.servicos,
        total: a.total, nome: a.nome, fone: a.fone, obs: a.obs, origem: "importado",
      });
      if (error) throw new Error(/sem_conflito|exclusion|23P01/i.test(error.message + error.code) ? "ocupado" : error.message);
    },
    async login(email, senha) { ok(await sb.auth.signInWithPassword({ email, password: senha })); },
    async logout() { await sb.auth.signOut(); },
    async souAdmin() { return ok(await sb.rpc("sou_admin")) === true; },
    onAuth(cb) {
      let atual; // só avisa quando o usuário realmente muda (evita redesenhar ao voltar à aba)
      sb.auth.onAuthStateChange((_evento, sessao) => {
        const id = sessao?.user?.id || null;
        if (id === atual) return;
        atual = id;
        setTimeout(() => cb(sessao?.user || null));
      });
    },
  };
}

export const store = DEMO ? demo : await criarSupabase();

export async function carregarConfig() {
  const c = await store.getConfig();
  return { ...PADRAO, ...c };
}
export async function semearExemplos() {
  for (const s of SERVICOS_EXEMPLO) await store.saveServico({ ...s });
}
