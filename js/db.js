// Camada de dados: Firebase (produção) ou localStorage (demonstração).
import { firebaseConfig, PADRAO, SERVICOS_EXEMPLO } from "./config.js";

export const DEMO = !firebaseConfig;
const UNIDADE = 15; // minutos — menor bloco de agenda

export const hhmmToMin = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
export const minToHhmm = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
export const arred = (min) => Math.ceil(min / UNIDADE) * UNIDADE;
export const dataISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmtDur = (min) => { const h = Math.floor(min / 60), m = min % 60; return (h ? h + "h" : "") + (m ? (h ? String(m).padStart(2, "0") : m + " min") : ""); };

function unidades(inicio, fim) { const r = []; for (let m = inicio; m < fim; m += UNIDADE) r.push(m); return r; }

/* ---------------- Cálculo de horários livres (comum aos dois modos) -------------- */
export function horariosLivres({ data, duracao, config, ocupados }) {
  const dur = arred(duracao);
  if (config.diasFechados?.includes(data)) return [];
  const [y, mo, d] = data.split("-").map(Number);
  const dia = new Date(y, mo - 1, d);
  const faixas = config.horarios?.[dia.getDay()] || [];
  const minimo = Date.now() + (config.antecedenciaH ?? 0) * 3600e3;
  const busy = new Set(ocupados);
  const out = [];
  for (const [ini, fim] of faixas) {
    const a = hhmmToMin(ini), b = hhmmToMin(fim);
    for (let t = a; t + dur <= b; t += config.passo || 30) {
      if (new Date(y, mo - 1, d, 0, t).getTime() < minimo) continue;
      if (unidades(t, t + dur).every((u) => !busy.has(u))) out.push(t);
    }
  }
  return out;
}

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
  async ocupados(data) { return L.get("blocos", {})[data] || []; },
  async agendar(a) {
    const blocos = L.get("blocos", {});
    const us = unidades(a.inicio, a.fim);
    if (us.some((u) => (blocos[a.data] || []).includes(u))) throw new Error("ocupado");
    blocos[a.data] = [...(blocos[a.data] || []), ...us];
    L.set("blocos", blocos);
    const ags = L.get("ags", []); a.id = uid(); a.criadoEm = Date.now(); ags.push(a); L.set("ags", ags);
    return a.id;
  },
  async listAgenda(data) { return L.get("ags", []).filter((a) => a.data === data).sort((a, b) => a.inicio - b.inicio); },
  async listProximos() {
    const hoje = dataISO(new Date());
    return L.get("ags", []).filter((a) => a.data >= hoje).sort((a, b) => a.data.localeCompare(b.data) || a.inicio - b.inicio);
  },
  async cancelar(a) {
    L.set("ags", L.get("ags", []).filter((x) => x.id !== a.id));
    const blocos = L.get("blocos", {});
    const us = unidades(a.inicio, a.fim);
    blocos[a.data] = (blocos[a.data] || []).filter((u) => !us.includes(u));
    L.set("blocos", blocos);
  },
  async login() { return true; }, async logout() {}, onAuth(cb) { cb({ email: "demo" }); },
};

/* ================================ FIREBASE ================================ */
async function criarFirebase() {
  const V = "10.12.2";
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const F = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
  const A = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
  const app = initializeApp(firebaseConfig);
  const db = F.getFirestore(app);
  const auth = A.getAuth(app);

  return {
    async getConfig() {
      const s = await F.getDoc(F.doc(db, "config", "geral"));
      return s.exists() ? s.data().valor ? JSON.parse(s.data().valor) : PADRAO : PADRAO;
    },
    // guardamos como texto JSON (Firestore não aceita arrays aninhados)
    async saveConfig(c) { await F.setDoc(F.doc(db, "config", "geral"), { valor: JSON.stringify(c) }); },
    async listServicos() {
      const q = await F.getDocs(F.query(F.collection(db, "servicos"), F.orderBy("ordem")));
      return q.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async saveServico(s) {
      const { id, ...dados } = s;
      if (id) await F.setDoc(F.doc(db, "servicos", id), dados);
      else await F.addDoc(F.collection(db, "servicos"), { ...dados, ordem: Date.now() });
    },
    async deleteServico(id) { await F.deleteDoc(F.doc(db, "servicos", id)); },
    async ocupados(data) {
      const q = await F.getDocs(F.query(F.collection(db, "blocos"), F.where("data", "==", data)));
      return q.docs.map((d) => d.data().m);
    },
    async agendar(a) {
      // Um documento por bloco de 15 min, com ID fixo "data_minuto".
      // Se algum já existir, a regra de segurança recusa e NADA é gravado
      // (evita duas clientes no mesmo horário).
      const batch = F.writeBatch(db);
      for (const m of unidades(a.inicio, a.fim))
        batch.set(F.doc(db, "blocos", `${a.data}_${m}`), { data: a.data, m });
      const ref = F.doc(F.collection(db, "agendamentos"));
      batch.set(ref, { ...a, criadoEm: Date.now() });
      try { await batch.commit(); } catch (e) { throw new Error("ocupado"); }
      return ref.id;
    },
    async listAgenda(data) {
      const q = await F.getDocs(F.query(F.collection(db, "agendamentos"), F.where("data", "==", data)));
      return q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.inicio - b.inicio);
    },
    async listProximos() {
      const q = await F.getDocs(F.query(F.collection(db, "agendamentos"), F.where("data", ">=", dataISO(new Date())), F.orderBy("data")));
      return q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.data.localeCompare(b.data) || a.inicio - b.inicio);
    },
    async cancelar(a) {
      const batch = F.writeBatch(db);
      batch.delete(F.doc(db, "agendamentos", a.id));
      for (const m of unidades(a.inicio, a.fim)) batch.delete(F.doc(db, "blocos", `${a.data}_${m}`));
      await batch.commit();
    },
    login: (email, senha) => A.signInWithEmailAndPassword(auth, email, senha),
    logout: () => A.signOut(auth),
    onAuth: (cb) => A.onAuthStateChanged(auth, cb),
  };
}

export const store = DEMO ? demo : await criarFirebase();

export async function carregarConfig() {
  const c = await store.getConfig();
  return { ...PADRAO, ...c };
}
export async function semearExemplos() {
  for (const s of SERVICOS_EXEMPLO) await store.saveServico({ ...s });
}
