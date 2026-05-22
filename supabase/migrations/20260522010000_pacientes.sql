-- PAC-01: Gestão de Pacientes
--
-- Cria as tabelas de domínio (pacientes, consultas, interações WhatsApp,
-- auditoria append-only), a view de resumo e RPCs necessárias. RLS apoia-se
-- em public.profiles (CAD-01) para isolamento por município/unidade
-- (RNF02/CA01).
--
-- Pressupõe que public.municipios, public.unidades_saude e public.profiles
-- já existem (criadas em HOSP-01 e CAD-01).

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table if not exists public.pacientes (
  id uuid primary key default gen_random_uuid(),
  municipio_id uuid not null references public.municipios(id) on delete cascade,
  unidade_id uuid not null references public.unidades_saude(id) on delete restrict,
  -- CPF jamais em texto. Hash SHA-256 dos dígitos para busca O(1) (RNF06/CA02).
  cpf_hash text not null,
  nome_completo text not null,
  telefone_whatsapp text,
  whatsapp_status text not null default 'sem_numero'
    check (whatsapp_status in ('ativo', 'invalido', 'falha', 'sem_numero')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (municipio_id, cpf_hash)
);
create index if not exists pacientes_municipio_idx on public.pacientes (municipio_id);
create index if not exists pacientes_unidade_idx on public.pacientes (unidade_id);
create index if not exists pacientes_nome_trgm_idx
  on public.pacientes using gin (lower(nome_completo) gin_trgm_ops);

create table if not exists public.consultas (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  unidade_id uuid not null references public.unidades_saude(id),
  especialidade text not null,
  data_consulta date not null,
  status text not null
    check (status in ('confirmada', 'compareceu', 'faltou', 'cancelada')),
  created_at timestamptz not null default now()
);
create index if not exists consultas_paciente_idx
  on public.consultas (paciente_id, data_consulta desc);

create table if not exists public.interacoes_whatsapp (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  mensagem text not null,
  enviado_em timestamptz not null default now(),
  delivery_status text not null
    check (delivery_status in ('enviado', 'entregue', 'lido', 'falha')),
  erro_descricao text,
  resposta_paciente text,
  created_at timestamptz not null default now()
);
create index if not exists interacoes_paciente_idx
  on public.interacoes_whatsapp (paciente_id, enviado_em desc);

-- Append-only (RNF07/CA09). Sem policies de INSERT/UPDATE/DELETE para
-- authenticated; inserts vão exclusivamente pelas RPCs security definer.
create table if not exists public.auditoria_acessos_pacientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  user_email text not null,
  ip text not null default 'unknown',
  paciente_id uuid references public.pacientes(id),
  acao text not null
    check (acao in (
      'lista_pacientes',
      'detalhe_paciente',
      'revelar_nome',
      'atualizar_whatsapp',
      'exportar_csv',
      'buscar_paciente'
    )),
  detalhes jsonb,
  ocorrido_em timestamptz not null default now()
);
create index if not exists auditoria_paciente_idx
  on public.auditoria_acessos_pacientes (paciente_id, ocorrido_em desc);
create index if not exists auditoria_user_idx
  on public.auditoria_acessos_pacientes (user_id, ocorrido_em desc);

-- ---------------------------------------------------------------------------
-- RLS (CA01/RNF02)
-- ---------------------------------------------------------------------------

alter table public.pacientes enable row level security;
alter table public.consultas enable row level security;
alter table public.interacoes_whatsapp enable row level security;
alter table public.auditoria_acessos_pacientes enable row level security;

drop policy if exists "perfil lê pacientes do seu escopo" on public.pacientes;
create policy "perfil lê pacientes do seu escopo"
  on public.pacientes for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
       where p.id = auth.uid()
         and p.municipio_id = pacientes.municipio_id
         and (p.papel = 'secretario' or p.unidade_id = pacientes.unidade_id)
    )
  );

drop policy if exists "perfil lê consultas do seu escopo" on public.consultas;
create policy "perfil lê consultas do seu escopo"
  on public.consultas for select to authenticated
  using (
    exists (
      select 1 from public.pacientes pa
        join public.profiles pf on pf.municipio_id = pa.municipio_id
       where pa.id = consultas.paciente_id
         and pf.id = auth.uid()
         and (pf.papel = 'secretario' or pf.unidade_id = pa.unidade_id)
    )
  );

drop policy if exists "perfil lê interações do seu escopo" on public.interacoes_whatsapp;
create policy "perfil lê interações do seu escopo"
  on public.interacoes_whatsapp for select to authenticated
  using (
    exists (
      select 1 from public.pacientes pa
        join public.profiles pf on pf.municipio_id = pa.municipio_id
       where pa.id = interacoes_whatsapp.paciente_id
         and pf.id = auth.uid()
         and (pf.papel = 'secretario' or pf.unidade_id = pa.unidade_id)
    )
  );

drop policy if exists "perfil lê o próprio histórico de auditoria"
  on public.auditoria_acessos_pacientes;
create policy "perfil lê o próprio histórico de auditoria"
  on public.auditoria_acessos_pacientes for select to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- View de resumo (RLS herdada via security_invoker)
-- ---------------------------------------------------------------------------

drop view if exists public.v_pacientes_resumo cascade;
create view public.v_pacientes_resumo
with (security_invoker = true)
as
select
  p.id,
  p.municipio_id,
  p.unidade_id,
  u.nome as unidade_nome,
  p.nome_completo,
  p.telefone_whatsapp,
  p.whatsapp_status,
  coalesce(stats.total_consultas_6m, 0) as total_consultas_6m,
  coalesce(stats.total_faltas_6m, 0) as total_faltas_6m,
  case
    when coalesce(stats.total_consultas_6m, 0) > 0
    then round((stats.total_faltas_6m::numeric / stats.total_consultas_6m) * 100, 1)
    else 0
  end as taxa_absenteismo,
  coalesce(stats.total_faltas_6m, 0) >= 3 as absenteismo_recorrente
from public.pacientes p
join public.unidades_saude u on u.id = p.unidade_id
left join lateral (
  select
    count(*) filter (
      where c.data_consulta >= current_date - interval '6 months'
    ) as total_consultas_6m,
    count(*) filter (
      where c.data_consulta >= current_date - interval '6 months'
        and c.status = 'faltou'
    ) as total_faltas_6m
  from public.consultas c
  where c.paciente_id = p.id
) stats on true;

grant select on public.v_pacientes_resumo to authenticated;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Auto-bootstrap de perfil (demo). Em produção esse vínculo viria de CAD-01.
create or replace function public.ensure_profile()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_existing uuid;
  v_municipio_id uuid;
begin
  if v_uid is null then
    raise exception 'Não autenticado';
  end if;

  select id into v_existing from public.profiles where id = v_uid;
  if v_existing is not null then
    return v_existing;
  end if;

  select email into v_email from auth.users where id = v_uid;

  select id into v_municipio_id
    from public.municipios where codigo_ibge = '3550308' limit 1;
  if v_municipio_id is null then
    select id into v_municipio_id from public.municipios order by nome limit 1;
  end if;

  insert into public.profiles
    (id, nome_completo, email, cargo, papel, municipio_id, termos_versao, termos_aceito_em)
  values
    (v_uid, v_email, v_email, 'Secretário(a) Municipal de Saúde',
     'secretario', v_municipio_id, '2026.05', now());

  return v_uid;
end;
$$;

grant execute on function public.ensure_profile() to authenticated;

-- Registra acesso a dados de paciente. Append-only (RNF07/CA05/CA09).
-- RNF03: CPF não chega a esta função; apenas paciente_id e detalhes sanitizados.
create or replace function public.registrar_acesso_paciente(
  p_acao text,
  p_paciente_id uuid default null,
  p_ip text default 'unknown',
  p_detalhes jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
begin
  if v_uid is null then
    raise exception 'Acesso não autorizado';
  end if;

  select email into v_email from public.profiles where id = v_uid;
  if v_email is null then
    select email into v_email from auth.users where id = v_uid;
  end if;

  if p_detalhes is not null then
    p_detalhes := p_detalhes - 'cpf' - 'telefone' - 'nome_completo';
  end if;

  insert into public.auditoria_acessos_pacientes
    (user_id, user_email, ip, paciente_id, acao, detalhes)
  values
    (v_uid, coalesce(v_email, 'desconhecido'),
     coalesce(p_ip, 'unknown'), p_paciente_id, p_acao, p_detalhes);
end;
$$;

grant execute on function public.registrar_acesso_paciente(text, uuid, text, jsonb) to authenticated;

-- Atualiza WhatsApp e dispara mensagem de teste (CA07).
create or replace function public.atualizar_whatsapp_paciente(
  p_paciente_id uuid,
  p_novo_numero text,
  p_ip text default 'unknown'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile record;
  v_municipio_nome text;
  v_pode boolean;
begin
  select id, papel, municipio_id, unidade_id, email
    into v_profile
    from public.profiles
   where id = auth.uid();

  if v_profile.id is null then
    raise exception 'Perfil não cadastrado';
  end if;

  select true into v_pode
    from public.pacientes p
   where p.id = p_paciente_id
     and p.municipio_id = v_profile.municipio_id
     and (v_profile.papel = 'secretario' or p.unidade_id = v_profile.unidade_id);

  if v_pode is null then
    raise exception 'Paciente fora do escopo de acesso';
  end if;

  select nome into v_municipio_nome
    from public.municipios where id = v_profile.municipio_id;

  update public.pacientes
     set telefone_whatsapp = p_novo_numero,
         whatsapp_status = 'ativo',
         updated_at = now()
   where id = p_paciente_id;

  insert into public.interacoes_whatsapp
    (paciente_id, mensagem, delivery_status)
  values (
    p_paciente_id,
    'Olá, este é o sistema Absens do Município de ' || v_municipio_nome
      || '. Seu contato foi atualizado com sucesso.',
    'enviado'
  );

  insert into public.auditoria_acessos_pacientes
    (user_id, user_email, ip, paciente_id, acao, detalhes)
  values (
    v_profile.id, v_profile.email, coalesce(p_ip, 'unknown'),
    p_paciente_id, 'atualizar_whatsapp',
    jsonb_build_object('numero_atualizado', true)
  );
end;
$$;

grant execute on function public.atualizar_whatsapp_paciente(uuid, text, text) to authenticated;
