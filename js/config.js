// ============================================================
//  CONFIGURAÇÃO DO SITE  — edite aqui
// ============================================================

export const NEGOCIO = {
  nome: "Anna Beatriz Lash Designer",
  nomeCurto: "Anna Beatriz",          // título grande do topo
  profissao: "Lash Designer",        // linha abaixo do nome
  iniciais: "AB",                    // usado se não houver logo
  logo: "img/logo.svg",              // logo completo (topo do site)
  monograma: "img/monograma.svg",    // só o "AB" (ícone e painel)
  frase: "Cílios e sobrancelhas com acabamento natural e delicado",
  // WhatsApp da Anna, só números, com 55 + DDD. Ex.: 5511999998888
  whatsapp: "5562982160946",
  instagram: "https://instagram.com/annabeatriz.sobrancelhas",
  endereco: "",                       // opcional (aparece na confirmação)
};

// Dados do Supabase (painel do Supabase → Project Settings → API / Data API):
//   url   = "Project URL"           ex.: https://abcdefgh.supabase.co
//   chave = chave pública "anon" ou "publishable" (NUNCA a "service_role"/"secret")
// Essa chave pode ficar no site: quem protege os dados são as regras do banco
// (arquivo supabase/schema.sql).
// Se trocar de projeto Supabase, atualize também o endereço em vercel.json (Content-Security-Policy).
// Enquanto estiver vazio, o site roda em MODO DEMONSTRAÇÃO (dados só no navegador).
export const supabaseConfig = {
  url: "https://kbtofsfgnqfzuadiwfro.supabase.co",
  chave: "sb_publishable_S3vY6YcrLKOir5BO7aLfpw__kUmN6wo",
};

// Valores iniciais dos horários (a Anna altera depois no painel)
export const PADRAO = {
  passo: 30,            // de quanto em quanto tempo oferece horários (min)
  antecedenciaH: 2,     // antecedência mínima para agendar (horas)
  diasAFrente: 45,      // até quantos dias à frente aceita agendamento
  // 0=domingo ... 6=sábado ; lista de faixas "HH:MM"
  horarios: {
    0: [],                    // domingo — folga
    1: [],                    // segunda — folga
    2: [["08:00", "18:00"]],  // terça
    3: [["08:00", "18:00"]],  // quarta
    4: [["08:00", "18:00"]],  // quinta
    5: [["08:00", "18:00"]],  // sexta
    6: [["08:00", "18:00"]],  // sábado
  },
  diasFechados: [],     // datas "AAAA-MM-DD" sem atendimento (folgas/feriados)
};

export const SERVICOS_EXEMPLO = [
  { categoria: "Cílios", nome: "Fio a fio", descricao: "Efeito natural, realça o olhar sem pesar.", preco: 150, duracao: 120 },
  { categoria: "Cílios", nome: "Volume russo", descricao: "Mais densidade e um olhar marcante.", preco: 190, duracao: 150 },
  { categoria: "Cílios", nome: "Manutenção de cílios", descricao: "Reposição dos fios em até 21 dias da aplicação.", preco: 100, duracao: 90 },
  { categoria: "Sobrancelhas", nome: "Design personalizado", descricao: "Desenhado conforme o formato do seu rosto.", preco: 35, duracao: 30 },
  { categoria: "Sobrancelhas", nome: "Design com henna", descricao: "Preenche falhas e define o formato.", preco: 50, duracao: 45 },
  { categoria: "Sobrancelhas", nome: "Brow lamination", descricao: "Fios alinhados e sobrancelha mais cheia.", preco: 120, duracao: 60 },
];
