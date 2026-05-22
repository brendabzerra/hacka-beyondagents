import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  // CAD-01 sempre direciona para o dashboard com ?welcome=1; password reset
  // direciona para /auth/reset-password. Usamos isso para decidir qual tela
  // de "link expirado" mostrar (CA06 vs reset-expired).
  const isSignup = next.includes("welcome=1");
  const expiredRedirect = isSignup
    ? `${origin}/cadastro/check-email?notice=link-expired`
    : `${origin}/login?notice=reset-expired`;

  if (!code) {
    return NextResponse.redirect(expiredRedirect);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(expiredRedirect);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
