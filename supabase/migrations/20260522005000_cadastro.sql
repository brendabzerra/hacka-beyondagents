-- CAD-01: Cadastro de gestor municipal (primeiro acesso).
--
-- Cria as tabelas de domínio usadas pela tela de cadastro:
--   * public.municipios       (mantida idempotente — HOSP-01 também a cria)
--   * public.unidades_saude   (idem)
--   * public.profiles         (perfil do gestor — vincula auth.users a município/unidade)
--   * public.termos_aceitos   (CA08 — registro append-only do aceite LGPD)
--
-- Mais o trigger on_auth_user_created, que lê o raw_user_meta_data preenchido
-- por src/app/cadastro/actions.ts no signUp e popula profiles + termos_aceitos
-- de forma atômica. Sem o trigger, o callback de ativação (RF09/CA07) não
-- consegue exibir o nome do município no banner de boas-vindas.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Municípios e unidades (idempotente — também serão tocadas por HOSP-01)
-- ---------------------------------------------------------------------------

create table if not exists public.municipios (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  uf text not null check (length(uf) = 2),
  codigo_ibge text unique,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists municipios_nome_idx on public.municipios (nome);

create table if not exists public.unidades_saude (
  id uuid primary key default gen_random_uuid(),
  municipio_id uuid not null references public.municipios(id) on delete cascade,
  nome text not null,
  tipo text not null default 'UBS',
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists unidades_saude_municipio_idx
  on public.unidades_saude (municipio_id);

-- A leitura pública (anon) é necessária para o formulário de cadastro
-- exibir a lista de municípios antes do gestor ter sessão.
alter table public.municipios enable row level security;
alter table public.unidades_saude enable row level security;

drop policy if exists "municípios visíveis publicamente" on public.municipios;
create policy "municípios visíveis publicamente"
  on public.municipios for select to anon, authenticated
  using (ativo = true);

drop policy if exists "unidades visíveis publicamente" on public.unidades_saude;
create policy "unidades visíveis publicamente"
  on public.unidades_saude for select to anon, authenticated
  using (ativo = true);

-- ---------------------------------------------------------------------------
-- Perfil do gestor (1:1 com auth.users)
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  nome_completo text not null,
  telefone text,
  cargo text not null,
  papel text not null check (papel in ('secretario', 'coordenador')),
  municipio_id uuid not null references public.municipios(id) on delete restrict,
  unidade_id uuid references public.unidades_saude(id) on delete restrict,
  termos_versao text not null,
  termos_aceito_em timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Coordenador sempre tem unidade; secretário nunca tem.
  constraint papel_unidade_consistente check (
    (papel = 'secretario' and unidade_id is null)
    or (papel = 'coordenador' and unidade_id is not null)
  )
);
create index if not exists profiles_municipio_idx on public.profiles (municipio_id);
create index if not exists profiles_unidade_idx on public.profiles (unidade_id);

alter table public.profiles enable row level security;

-- O gestor lê apenas o próprio perfil (até DASH-01 expandir o escopo).
drop policy if exists "perfil próprio: select" on public.profiles;
create policy "perfil próprio: select"
  on public.profiles for select to authenticated
  using (id = auth.uid());

drop policy if exists "perfil próprio: update" on public.profiles;
create policy "perfil próprio: update"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Registro de aceite LGPD (CA08) — append-only.
-- ---------------------------------------------------------------------------

create table if not exists public.termos_aceitos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  email text not null,
  versao text not null,
  aceito_em timestamptz not null default now(),
  ip_origem text not null default 'unknown',
  user_agent text
);
create index if not exists termos_aceitos_user_idx
  on public.termos_aceitos (user_id, aceito_em desc);
create index if not exists termos_aceitos_email_idx
  on public.termos_aceitos (email, aceito_em desc);

alter table public.termos_aceitos enable row level security;

-- O gestor consegue ler o próprio histórico (útil para tela de privacidade
-- futura). Sem políticas de INSERT/UPDATE/DELETE: a única gravação válida
-- vem do trigger security definer abaixo.
drop policy if exists "aceites próprios: select" on public.termos_aceitos;
create policy "aceites próprios: select"
  on public.termos_aceitos for select to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Trigger handle_new_user — popular profiles + termos_aceitos a partir
-- dos metadados enviados pelo signUp (src/app/cadastro/actions.ts).
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_papel text;
  v_unidade uuid;
  v_municipio uuid;
  v_aceito_em timestamptz;
begin
  -- Só popula se o signUp veio do fluxo CAD-01. Outros fluxos (ex.: convite
  -- administrativo) seguem sem perfil até serem completados manualmente.
  if (v_meta->>'absens_cadastro')::boolean is not true then
    return new;
  end if;

  v_papel := coalesce(v_meta->>'papel', 'secretario');
  v_municipio := nullif(v_meta->>'municipio_id', '')::uuid;
  v_unidade := nullif(v_meta->>'unidade_id', '')::uuid;
  v_aceito_em := coalesce(
    nullif(v_meta->>'termos_aceito_em', '')::timestamptz,
    now()
  );

  if v_municipio is null then
    raise exception 'CAD-01: municipio_id ausente em raw_user_meta_data';
  end if;

  insert into public.profiles (
    id, email, nome_completo, telefone, cargo, papel,
    municipio_id, unidade_id, termos_versao, termos_aceito_em
  ) values (
    new.id,
    lower(new.email),
    coalesce(v_meta->>'nome_completo', new.email),
    nullif(v_meta->>'telefone', ''),
    coalesce(v_meta->>'cargo', '—'),
    v_papel,
    v_municipio,
    case when v_papel = 'coordenador' then v_unidade else null end,
    coalesce(v_meta->>'termos_versao', 'sem-versao'),
    v_aceito_em
  )
  on conflict (id) do nothing;

  insert into public.termos_aceitos (
    user_id, email, versao, aceito_em, ip_origem, user_agent
  ) values (
    new.id,
    lower(new.email),
    coalesce(v_meta->>'termos_versao', 'sem-versao'),
    v_aceito_em,
    coalesce(nullif(v_meta->>'ip_origem', ''), 'unknown'),
    nullif(v_meta->>'user_agent', '')
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Seed mínimo — necessário para a tela de cadastro listar opções e para
-- o seed de PAC-01 (que procura o município 3550308) funcionar.
-- ---------------------------------------------------------------------------

insert into public.municipios (nome, uf, codigo_ibge)
values
  ('São Paulo', 'SP', '3550308'),
  ('Campinas', 'SP', '3509502'),
  ('Rio de Janeiro', 'RJ', '3304557'),
  ('Belo Horizonte', 'MG', '3106200')
on conflict (codigo_ibge) do nothing;

-- Unidades para São Paulo (referenciadas pelo seed de pacientes).
insert into public.unidades_saude (municipio_id, nome, tipo)
select m.id, u.nome, u.tipo
from public.municipios m
cross join (values
  ('UBS Vila Mariana', 'UBS'),
  ('UBS Pinheiros', 'UBS'),
  ('UBS Santana', 'UBS')
) as u(nome, tipo)
where m.codigo_ibge = '3550308'
  and not exists (
    select 1 from public.unidades_saude us
     where us.municipio_id = m.id and us.nome = u.nome
  );
