// Peças visuais comuns ao site e ao painel
export const $ = (s) => document.querySelector(s);
export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const ICONE = {
  cilios: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M6 26c5-6 11-9 18-9s13 3 18 9"/><path d="M6 26c5 5 11 7 18 7s13-2 18-7"/><circle cx="24" cy="25" r="5"/><path d="M10 21l-3-4M15 18l-2-5M20 16.5l-1-5M28 16.5l1-5M33 18l2-5M38 21l3-4"/></svg>`,
  sobrancelha: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M7 24c6-7 15-10 24-8 4 1 7 3 10 6"/><path d="M9 26c6-5 14-7 22-6 3 .5 6 2 9 4"/><path d="M12 22l1-3M17 19l1-3M22 17.5l.5-3M27 17l.5-3M32 17.5l1-2.6M36 19.5l1.4-2.4"/><path d="M14 33c3 2 7 3 10 3s7-1 10-3" opacity=".5"/></svg>`,
  relogio: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>`,
  whatsapp: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.5 2.5 2.5 4.5 5 5l1.2-1.2 2 1-1 2c-4 0-8-4-8-8l2-1 1 2z" stroke-width="1.2"/></svg>`,
};

// Categoria do serviço (usa o campo; se vazio, deduz pelo nome)
export function categoriaDe(s) {
  if (s.categoria) return s.categoria;
  const n = (s.nome || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/labi|boca|gloss|buco/.test(n)) return "Lábios";
  if (/sobrancel|henna|brow|design/.test(n)) return "Sobrancelhas";
  if (/cilio|fio a fio|volume|lash|manuten|efeito|brasileiro|rimel|wispy|fox|sirena|slim|delineado|molhado|boneca|rainha|poderosa|chocolate|mega/.test(n)) return "Cílios";
  return "Outros";
}
const ehSobrancelha = (s) => /sobrancel|l[áa]bio/i.test(categoriaDe(s));

// Miniatura: foto se houver, senão ícone delicado
export function fotoHTML(s, extra = "") {
  return s.foto
    ? `<div class="ph ${extra}" style="background-image:url('${s.foto}')" role="img" aria-label="${esc(s.nome)}"></div>`
    : `<div class="ph ${extra}">${ehSobrancelha(s) ? ICONE.sobrancelha : ICONE.cilios}</div>`;
}

// Ordem das seções no site: as principais primeiro, depois as outras na ordem em que aparecem
const ORDEM_CATEGORIAS = ["Cílios", "Sobrancelhas", "Lábios"];
export function agrupar(servicos) {
  const grupos = new Map();
  for (const s of servicos) { const c = categoriaDe(s); if (!grupos.has(c)) grupos.set(c, []); grupos.get(c).push(s); }
  const pos = (c) => { const i = ORDEM_CATEGORIAS.indexOf(c); return i < 0 ? 99 : i; };
  return new Map([...grupos].sort((a, b) => pos(a[0]) - pos(b[0])));
}
