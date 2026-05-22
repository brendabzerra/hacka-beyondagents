import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  let payload: { email?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const email =
    typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";

  // Sempre devolvemos 200 quando o formato é válido para não revelar
  // se um e-mail está cadastrado (CA03 / RNF03 — defesa contra enumeração).
  if (!EMAIL_REGEX.test(email)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const supabase = await createClient();
  const origin = request.nextUrl.origin;

  // Supabase gera link com expiração padrão. O comportamento de 1h (RF04/CA04)
  // depende da configuração do projeto em Authentication → Email Templates.
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/auth/reset-password`,
  });

  return NextResponse.json({ ok: true });
}
