-- =====================================================================
--  Agenda Ana Beatriz Lash Designer — banco de dados (Supabase)
--  Cole TUDO no Supabase → SQL Editor → New query → Run.
--  Pode rodar de novo sem problema (é idempotente).
--
--  >>> ANTES DE RODAR: troque EMAIL_DA_ANA@gmail.com pelo e-mail
--      que a Ana vai usar para entrar no painel. <<<
-- =====================================================================

create extension if not exists btree_gist;

-- Quem é a administradora
create or replace function public.is_admin() returns boolean
language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = lower('EMAIL_DA_ANA@gmail.com')
$$;

create or replace function public.sou_admin() returns boolean
language sql stable as $$ select public.is_admin() $$;

-- ---------------------------------------------------------------- serviços
create table if not exists public.servicos (
  id        uuid primary key default gen_random_uuid(),
  nome      text not null check (char_length(nome) between 1 and 80),
  descricao text not null default '' check (char_length(descricao) <= 300),
  preco     numeric(10,2) not null default 0 check (preco >= 0),
  duracao   int not null check (duracao between 15 and 720),
  foto      text not null default '',            -- imagem reduzida (data URL)
  ordem     bigint not null default (extract(epoch from now()) * 1000)::bigint
);
-- (v2) categoria do serviço: "Cílios", "Sobrancelhas"...
alter table public.servicos add column if not exists categoria text not null default '';
alter table public.servicos enable row level security;
drop policy if exists "servicos: todos leem" on public.servicos;
drop policy if exists "servicos: admin altera" on public.servicos;
create policy "servicos: todos leem"   on public.servicos for select using (true);
create policy "servicos: admin altera" on public.servicos for all
  using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------ configuração
create table if not exists public.config (
  id    int primary key default 1 check (id = 1),
  valor jsonb not null
);
alter table public.config enable row level security;
drop policy if exists "config: todos leem" on public.config;
drop policy if exists "config: admin altera" on public.config;
create policy "config: todos leem"   on public.config for select using (true);
create policy "config: admin altera" on public.config for all
  using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------ agendamentos
create table if not exists public.agendamentos (
  id        uuid primary key default gen_random_uuid(),
  data      date not null,
  inicio    int  not null check (inicio between 0 and 1439),   -- minutos desde 00:00
  fim       int  not null check (fim > inicio and fim <= 1440),
  duracao   int  not null,
  servicos  text[] not null,
  total     numeric(10,2) not null default 0,
  nome      text not null check (char_length(nome) between 1 and 80),
  fone      text not null check (char_length(fone) <= 20),
  obs       text not null default '' check (char_length(obs) <= 300),
  origem    text not null default 'site',
  criado_em timestamptz not null default now(),
  -- TRAVA: impossível existir dois agendamentos sobrepostos no mesmo dia
  constraint sem_conflito exclude using gist (data with =, int4range(inicio, fim) with &&)
);
alter table public.agendamentos enable row level security;
drop policy if exists "agendamentos: só admin" on public.agendamentos;
create policy "agendamentos: só admin" on public.agendamentos for all
  using (public.is_admin()) with check (public.is_admin());
-- (clientes NÃO leem nem gravam a tabela direto; usam as duas funções abaixo)

-- Horários ocupados de um dia — sem nome/telefone de ninguém
create or replace function public.horarios_ocupados(p_data date)
returns table (inicio int, fim int)
language sql stable security definer set search_path = public as $$
  select a.inicio, a.fim from public.agendamentos a where a.data = p_data
$$;

-- Criar agendamento. Duração e valor são calculados AQUI a partir dos
-- serviços (a cliente não consegue mandar valor ou duração falsos).
-- Para clientes, o banco também confere: expediente, folgas, horário já
-- passado e no máximo 3 agendamentos futuros por telefone (anti-spam).
-- A Ana (admin) pode encaixar fora dessas regras pelo painel.
create or replace function public.agendar(
  p_data date, p_inicio int, p_servicos uuid[],
  p_nome text, p_fone text, p_obs text default '', p_total numeric default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_dur int; v_total numeric; v_nomes text[]; v_id uuid;
  v_admin boolean := public.is_admin();
  v_agora timestamp := now() at time zone 'America/Sao_Paulo';
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_fone text := regexp_replace(coalesce(p_fone, ''), '\D', '', 'g');
  v_cfg jsonb; v_dentro boolean;
begin
  select (ceil(sum(s.duracao) / 15.0) * 15)::int, sum(s.preco), array_agg(s.nome order by s.ordem)
    into v_dur, v_total, v_nomes
    from public.servicos s where s.id = any(p_servicos);
  if v_dur is null then raise exception 'servico invalido'; end if;

  if not v_admin then
    if p_data < v_hoje or p_data > v_hoje + 366 then raise exception 'data invalida'; end if;
    if p_data = v_hoje and p_inicio <= extract(hour from v_agora) * 60 + extract(minute from v_agora) then
      raise exception 'horario passado';
    end if;
    if p_inicio % 15 <> 0 then raise exception 'horario invalido'; end if;
    if char_length(trim(coalesce(p_nome, ''))) < 2 then raise exception 'nome invalido'; end if;
    if length(v_fone) not between 10 and 13 then raise exception 'telefone invalido'; end if;
    if (select count(*) from public.agendamentos a
        where a.data >= v_hoje and regexp_replace(a.fone, '\D', '', 'g') = v_fone) >= 3 then
      raise exception 'limite de agendamentos';
    end if;
    select c.valor into v_cfg from public.config c where c.id = 1;
    if v_cfg is not null then
      if coalesce(v_cfg -> 'diasFechados', '[]'::jsonb) ? p_data::text then raise exception 'dia fechado'; end if;
      select exists (
        select 1 from jsonb_array_elements(coalesce(v_cfg -> 'horarios' -> (extract(dow from p_data)::int)::text, '[]'::jsonb)) f
        where p_inicio >= split_part(f ->> 0, ':', 1)::int * 60 + split_part(f ->> 0, ':', 2)::int
          and p_inicio + v_dur <= split_part(f ->> 1, ':', 1)::int * 60 + split_part(f ->> 1, ':', 2)::int
      ) into v_dentro;
      if not v_dentro then raise exception 'fora do expediente'; end if;
    end if;
  end if;

  insert into public.agendamentos (data, inicio, fim, duracao, servicos, total, nome, fone, obs, origem)
  values (p_data, p_inicio, p_inicio + v_dur, v_dur, v_nomes,
          case when v_admin and p_total is not null then p_total else v_total end,
          trim(p_nome), trim(p_fone), coalesce(p_obs, ''),
          case when v_admin then 'manual' else 'site' end)
  returning id into v_id;
  return v_id;
exception when exclusion_violation then
  raise exception 'ocupado';
end $$;

-- Horário padrão (só é criado se ainda não existir; depois a Ana muda no painel)
insert into public.config (id, valor) values (1, '{
  "passo": 30, "antecedenciaH": 2, "diasAFrente": 45, "diasFechados": [],
  "horarios": {"0": [], "1": [],
    "2": [["08:00","18:00"]], "3": [["08:00","18:00"]], "4": [["08:00","18:00"]],
    "5": [["08:00","18:00"]], "6": [["08:00","18:00"]]}
}') on conflict (id) do nothing;

-- Permissões explícitas (funciona mesmo com "Grant API access automatically" desligado).
-- O que cada um pode REALMENTE ver/alterar é limitado pelas regras RLS acima.
grant usage on schema public to anon, authenticated;
grant select on public.servicos, public.config to anon, authenticated;
grant insert, update, delete on public.servicos, public.config to authenticated;
grant select, insert, update, delete on public.agendamentos to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

revoke all on function public.agendar(date, int, uuid[], text, text, text, numeric) from public;
grant execute on function public.agendar(date, int, uuid[], text, text, text, numeric) to anon, authenticated;
grant execute on function public.horarios_ocupados(date) to anon, authenticated;
grant execute on function public.sou_admin() to anon, authenticated;

create index if not exists agendamentos_data_idx on public.agendamentos (data);
