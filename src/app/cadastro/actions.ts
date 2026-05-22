"use server";

import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
  PASSWORD_RULES,
  SPECIAL_CHAR_REGEX,
  TERMS_VERSION,
} from "./constants";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// CA01 — sucesso (gestor recebe e-mail e cai na tela "verifique seu e-mail")
// CA03 — e-mail já cadastrado: aviso específico com CTA para login
// CA04 — município inválido: orientação sobre falar com CS
// CA05 — termos não marcados: bloqueado no UI; aqui é a defesa em profundidade
export type SignUpState =
  | { status: "idle" }
  | { status: "error"; message: string; field?: string }
  | { status: "duplicate" }
  | { status: "submitted"; email: string };

const initialState: SignUpState = { status: "idle" };
export { initialState as signUpInitialState };

function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_RULES.minLength) {
    return `Sua senha precisa ter pelo menos ${PASSWORD_RULES.minLength} caracteres.`;
  }
  if (PASSWORD_RULES.requireUppercase && !/[A-Z]/.test(password)) {
    return "Sua senha precisa ter pelo menos uma letra maiúscula.";
  }
  if (PASSWORD_RULES.requireNumber && !/[0-9]/.test(password)) {
    return "Sua senha precisa ter pelo menos um número.";
  }
  if (PASSWORD_RULES.requireSpecial && !SPECIAL_CHAR_REGEX.test(password)) {
    return "Sua senha precisa ter pelo menos um caractere especial.";
  }
  return null;
}

async function resolveClientContext() {
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown";
  const userAgent = h.get("user-agent") ?? "unknown";
  const proto = h.get("x-forwarded-proto") ?? "https";
  const host = h.get("host") ?? "localhost:3000";
  const origin = `${proto}://${host}`;
  return { ip, userAgent, origin };
}

export async function signUpAction(
  _prev: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  const nomeCompleto = String(formData.get("nome_completo") ?? "").trim();
  const rawEmail = String(formData.get("email") ?? "").trim();
  const telefone = String(formData.get("telefone") ?? "").trim();
  const cargo = String(formData.get("cargo") ?? "").trim();
  const papel = String(formData.get("papel") ?? "");
  const municipioId = String(formData.get("municipio_id") ?? "");
  const unidadeId = String(formData.get("unidade_id") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");
  const aceitouTermos = String(formData.get("aceitou_termos") ?? "") === "1";

  // RF01 — campos obrigatórios
  if (nomeCompleto.length < 3) {
    return {
      status: "error",
      message: "Informe seu nome completo.",
      field: "nome_completo",
    };
  }
  if (!EMAIL_REGEX.test(rawEmail)) {
    return {
      status: "error",
      message: "E-mail institucional inválido.",
      field: "email",
    };
  }
  if (!UUID_REGEX.test(municipioId)) {
    return {
      status: "error",
      message:
        "Selecione um município válido. Se o seu não aparece, entre em contato com o CS da Beyond.",
      field: "municipio_id",
    };
  }
  if (cargo.length < 2) {
    return {
      status: "error",
      message: "Informe o seu cargo.",
      field: "cargo",
    };
  }
  if (papel !== "secretario" && papel !== "coordenador") {
    return {
      status: "error",
      message: "Selecione um perfil de acesso.",
      field: "papel",
    };
  }
  if (papel === "coordenador" && !UUID_REGEX.test(unidadeId)) {
    return {
      status: "error",
      message: "Selecione a unidade de saúde de responsabilidade.",
      field: "unidade_id",
    };
  }

  const passwordError = validatePassword(password);
  if (passwordError) {
    return { status: "error", message: passwordError, field: "password" };
  }
  if (password !== confirmPassword) {
    return {
      status: "error",
      message: "As senhas não coincidem.",
      field: "confirm_password",
    };
  }

  // CA05 — defesa em profundidade caso o JS no cliente esteja desabilitado
  if (!aceitouTermos) {
    return {
      status: "error",
      message:
        "Para criar sua conta, é necessário aceitar os Termos de Uso e a Política de Privacidade.",
      field: "aceitou_termos",
    };
  }

  const email = rawEmail.toLowerCase();
  const supabase = await createClient();

  // Antes de chamar signUp, validamos que o município existe e está ativo —
  // dá erro melhor que o trigger falhar por FK.
  const { data: municipio, error: municipioError } = await supabase
    .from("municipios")
    .select("id, ativo")
    .eq("id", municipioId)
    .single();

  if (municipioError || !municipio || !municipio.ativo) {
    return {
      status: "error",
      message:
        "Município não encontrado. Entre em contato com o CS da Beyond para adicionar seu município.",
      field: "municipio_id",
    };
  }

  if (papel === "coordenador") {
    const { data: unidade, error: unidadeError } = await supabase
      .from("unidades_saude")
      .select("id, municipio_id, ativo")
      .eq("id", unidadeId)
      .single();

    if (
      unidadeError ||
      !unidade ||
      !unidade.ativo ||
      unidade.municipio_id !== municipioId
    ) {
      return {
        status: "error",
        message:
          "Unidade de saúde inválida para o município selecionado.",
        field: "unidade_id",
      };
    }
  }

  const { ip, userAgent, origin } = await resolveClientContext();
  const aceitoEm = new Date().toISOString();

  // CA07 — após ativação, redireciona ao Dashboard com banner de boas-vindas.
  const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(
    "/dashboard?welcome=1",
  )}`;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        // Marca que esse signup veio do CAD-01 — o trigger no banco usa isso
        // para popular profiles + termos_aceitos.
        absens_cadastro: true,
        nome_completo: nomeCompleto,
        telefone: telefone || null,
        cargo,
        papel,
        municipio_id: municipioId,
        unidade_id: papel === "coordenador" ? unidadeId : null,
        termos_versao: TERMS_VERSION,
        termos_aceito_em: aceitoEm,
        ip_origem: ip,
        user_agent: userAgent.slice(0, 500),
        // Handshake com DASH-01 (src/lib/dashboard/role.ts) — lê do user_metadata
        // até que o dashboard passe a consultar a tabela profiles.
        full_name: nomeCompleto,
        role: papel === "coordenador" ? "coordinator" : "secretary",
        unit_id: papel === "coordenador" ? unidadeId : null,
      },
    },
  });

  if (error) {
    // Erros distintos de duplicidade — log no servidor para investigação.
    console.error("[CAD-01] signUp error:", error.message);
    return {
      status: "error",
      message:
        "Não foi possível concluir o cadastro agora. Tente novamente em instantes.",
    };
  }

  // CA03 — Supabase, com confirmação de e-mail ativada, retorna sucesso "vazio"
  // (identities = []) quando o e-mail já existe, para evitar enumeração.
  // Aqui escolhemos uma UX clara, conforme spec.
  const identities = data.user?.identities ?? [];
  if (data.user && identities.length === 0) {
    return { status: "duplicate" };
  }

  // RF07 — conta criada com status "pendente de verificação".
  // RF08 — e-mail de verificação foi disparado pelo Supabase.
  // Salvamos o e-mail num cookie curto para a tela /cadastro/check-email
  // poder oferecer o reenvio sem pedir o e-mail de novo.
  const jar = await cookies();
  jar.set("absens_pending_signup", email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24, // 24h, alinhado a RF10
  });

  return { status: "submitted", email };
}

export type ResendState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "error"; message: string };

export const resendInitialState: ResendState = { status: "idle" };

// RF10 / CA06 — reenvio do link de verificação.
export async function resendVerificationAction(
  _prev: ResendState,
  formData: FormData,
): Promise<ResendState> {
  const rawEmail = String(formData.get("email") ?? "").trim();
  if (!EMAIL_REGEX.test(rawEmail)) {
    return { status: "error", message: "Informe um e-mail válido." };
  }

  const email = rawEmail.toLowerCase();
  const supabase = await createClient();
  const { origin } = await resolveClientContext();

  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(
        "/dashboard?welcome=1",
      )}`,
    },
  });

  if (error) {
    console.error("[CAD-01] resend error:", error.message);
    // Resposta genérica para não vazar status de conta.
    return { status: "sent" };
  }

  return { status: "sent" };
}
