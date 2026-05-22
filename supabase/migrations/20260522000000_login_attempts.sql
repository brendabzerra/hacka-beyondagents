-- LOGIN-01: controle de tentativas e bloqueio (RF07 / CA02 / RNF03)
--
-- Tabela registra cada tentativa falha (por e-mail + ip). RPCs anexas
-- são chamadas pelo server action /login para checar e gravar bloqueios.
-- 5 falhas em 30min → bloqueio de 30min (RF07).

create extension if not exists pgcrypto;

create table if not exists public.login_attempts (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  ip text not null default 'unknown',
  attempted_at timestamptz not null default now(),
  locked_until timestamptz
);

create index if not exists login_attempts_email_idx
  on public.login_attempts (email, attempted_at desc);

create index if not exists login_attempts_ip_idx
  on public.login_attempts (ip, attempted_at desc);

alter table public.login_attempts enable row level security;

-- Sem policies para usuários autenticados: as RPCs abaixo usam
-- security definer e são o único ponto de acesso pretendido.

create or replace function public.check_login_lock(
  p_email text,
  p_ip text
)
returns table (locked boolean, locked_until timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_locked_until timestamptz;
begin
  select max(la.locked_until)
    into v_locked_until
  from public.login_attempts la
  where (la.email = lower(p_email) or la.ip = p_ip)
    and la.locked_until is not null
    and la.locked_until > now();

  if v_locked_until is not null then
    return query select true, v_locked_until;
  else
    return query select false, null::timestamptz;
  end if;
end;
$$;

create or replace function public.record_failed_login(
  p_email text,
  p_ip text
)
returns table (locked boolean, locked_until timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent_count int;
  v_lock_until timestamptz;
begin
  insert into public.login_attempts (email, ip)
  values (lower(p_email), coalesce(p_ip, 'unknown'));

  select count(*)
    into v_recent_count
  from public.login_attempts la
  where la.email = lower(p_email)
    and la.attempted_at > now() - interval '30 minutes';

  if v_recent_count >= 5 then
    v_lock_until := now() + interval '30 minutes';
    update public.login_attempts
       set locked_until = v_lock_until
     where email = lower(p_email)
       and attempted_at > now() - interval '30 minutes'
       and locked_until is null;

    return query select true, v_lock_until;
  else
    return query select false, null::timestamptz;
  end if;
end;
$$;

create or replace function public.clear_login_attempts(
  p_email text,
  p_ip text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.login_attempts
   where email = lower(p_email)
      or ip = p_ip;
end;
$$;

-- RPCs devem ser invocáveis pelo papel anon (chamadas pré-autenticação).
grant execute on function public.check_login_lock(text, text) to anon, authenticated;
grant execute on function public.record_failed_login(text, text) to anon, authenticated;
grant execute on function public.clear_login_attempts(text, text) to anon, authenticated;
