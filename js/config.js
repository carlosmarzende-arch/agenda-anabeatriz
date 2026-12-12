// ============================================================
//  CONFIGURAÇÃO DO SITE  — edite aqui
// ============================================================

export const NEGOCIO = {
  nome: "Ana Beatriz Lash Designer",
  subtitulo: "Cílios & Sobrancelhas",
  // WhatsApp da Ana, só números, com 55 + DDD. Ex.: 5511999998888
  whatsapp: "5562982160946",
  instagram: "https://instagram.com/annabeatriz.sobrancelhas", // coloque o link do perfil
  endereco: "",                        // opcional
};

// Dados do Supabase (painel do Supabase → Project Settings → API / Data API):
//   url   = "Project URL"           ex.: https://abcdefgh.supabase.co
//   chave = chave pública "anon" ou "publishable" (NUNCA a "service_role"/"secret")
// Essa chave pode ficar no site: quem protege os dados são as regras do banco
// (arquivo supabase/schema.sql).
// Enquanto estiver vazio, o site roda em MODO DEMONSTRAÇÃO (dados só no navegador).
export const supabaseConfig = {
  url: "https://kbtofsfgnqfzuadiwfro.supabase.co",
  chave: "sb_publishable_S3vY6YcrLKOir5BO7aLfpw__kUmN6wo",
};

// Valores iniciais dos horários (a Ana altera depois no painel)
export const PADRAO = {
  passo: 30,            // de quanto em quanto tempo oferece horários (min)
  antecedenciaH: 2,     // antecedência mínima para agendar (horas)
  diasAFrente: 45,      // até quantos dias à frente aceita agendamento
  // 0=domingo ... 6=sábado ; lista de faixas "HH:MM"
  horarios: {
    0: [],
    1: [["09:00", "12:00"], ["13:30", "18:00"]],
    2: [["09:00", "12:00"], ["13:30", "18:00"]],
    3: [["09:00", "12:00"], ["13:30", "18:00"]],
    4: [["09:00", "12:00"], ["13:30", "18:00"]],
    5: [["09:00", "12:00"], ["13:30", "18:00"]],
    6: [["09:00", "14:00"]],
  },
  diasFechados: [],     // datas "AAAA-MM-DD" sem atendimento (folgas/feriados)
};

export const SERVICOS_EXEMPLO = [
  { nome: "Alongamento de cílios – Fio a fio", descricao: "Aplicação fio a fio, efeito natural e delicado.", preco: 150, duracao: 120 },
  { nome: "Alongamento de cílios – Volume russo", descricao: "Mais volume e densidade, olhar marcante.", preco: 190, duracao: 150 },
  { nome: "Manutenção de cílios", descricao: "Reposição dos fios (até 21 dias da aplicação).", preco: 100, duracao: 90 },
  { nome: "Design de sobrancelha", descricao: "Design personalizado conforme o formato do rosto.", preco: 35, duracao: 30 },
  { nome: "Design com henna", descricao: "Design + henna para preencher falhas.", preco: 50, duracao: 45 },
  { nome: "Brow lamination", descricao: "Fios alinhados e sobrancelha mais cheia.", preco: 120, duracao: 60 },
];
