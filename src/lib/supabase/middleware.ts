import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard"];

const SESSION_MAX_MS = 1000 * 60 * 60 * 8; // 8h (RF09)

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: do not run code between createServerClient and getUser —
  // it can cause unpredictable session-refresh issues.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // RF09 — sessão sem "manter conectado" expira após 8h em valor absoluto.
  // O timer de idle (30min, RF10) é tratado client-side pelo SessionMonitor.
  if (user) {
    const keep = request.cookies.get("absens_keep_signed_in")?.value === "1";
    const loginAtRaw = request.cookies.get("absens_login_at")?.value;
    const loginAt = loginAtRaw ? Number(loginAtRaw) : NaN;

    if (!keep && Number.isFinite(loginAt) && Date.now() - loginAt > SESSION_MAX_MS) {
      await supabase.auth.signOut();
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "?notice=expired";
      const response = NextResponse.redirect(url);
      response.cookies.delete("absens_keep_signed_in");
      response.cookies.delete("absens_login_at");
      return response;
    }
  }

  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));

  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (pathname === "/login" && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
