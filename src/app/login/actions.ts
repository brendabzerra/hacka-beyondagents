"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SignInState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "locked"; lockedUntil: string };

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SESSION_MAX_SECONDS = 60 * 60 * 8; // 8 horas (RF09)
const REMEMBER_MAX_SECONDS = 60 * 60 * 24 * 30; // 30 dias (RF08, CA06)

export async function signInAction(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const rawEmail = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const remember = String(formData.get("remember") ?? "0") === "1";

  if (!EMAIL_REGEX.test(rawEmail) || password.length === 0) {
    return {
      status: "error",
      message: "Credenciais inválidas. Verifique seu e-mail e senha.",
    };
  }

  const email = rawEmail.toLowerCase();
  const ip = await resolveClientIp();
  const supabase = await createClient();

  // RF07/CA02/RNF03 — checa bloqueio antes de tentar autenticar
  const lockStatus = await checkLockout(supabase, email, ip);
  if (lockStatus.locked) {
    return { status: "locked", lockedUntil: lockStatus.lockedUntil };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  // RF06 — mensagem genérica em caso de credenciais incorretas
  if (error || !data.session) {
    const recorded = await recordFailedAttempt(supabase, email, ip);
    if (recorded?.locked) {
      return { status: "locked", lockedUntil: recorded.lockedUntil };
    }
    return {
      status: "error",
      message: "Credenciais inválidas. Verifique seu e-mail e senha.",
    };
  }

  await clearAttempts(supabase, email, ip);
  await persistSessionPreference(remember);

  redirect("/dashboard");
}

async function resolveClientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

type LockResult =
  | { locked: false }
  | { locked: true; lockedUntil: string };

async function checkLockout(
  supabase: Awaited<ReturnType<typeof createClient>>,
  email: string,
  ip: string,
): Promise<LockResult> {
  const { data, error } = await supabase.rpc("check_login_lock", {
    p_email: email,
    p_ip: ip,
  });

  if (error || !data) return { locked: false };

  const row = Array.isArray(data) ? data[0] : data;
  if (row?.locked && row?.locked_until) {
    return { locked: true, lockedUntil: row.locked_until as string };
  }
  return { locked: false };
}

async function recordFailedAttempt(
  supabase: Awaited<ReturnType<typeof createClient>>,
  email: string,
  ip: string,
): Promise<LockResult | null> {
  const { data, error } = await supabase.rpc("record_failed_login", {
    p_email: email,
    p_ip: ip,
  });

  if (error || !data) return null;

  const row = Array.isArray(data) ? data[0] : data;
  if (row?.locked && row?.locked_until) {
    return { locked: true, lockedUntil: row.locked_until as string };
  }
  return { locked: false };
}

async function clearAttempts(
  supabase: Awaited<ReturnType<typeof createClient>>,
  email: string,
  ip: string,
): Promise<void> {
  await supabase.rpc("clear_login_attempts", {
    p_email: email,
    p_ip: ip,
  });
}

async function persistSessionPreference(remember: boolean) {
  const jar = await cookies();
  const maxAge = remember ? REMEMBER_MAX_SECONDS : SESSION_MAX_SECONDS;
  const sharedOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };

  jar.set("absens_keep_signed_in", remember ? "1" : "0", sharedOptions);
  jar.set("absens_login_at", String(Date.now()), sharedOptions);
}
