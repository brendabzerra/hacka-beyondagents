import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SessionMonitor } from "@/components/session-monitor";
import { buildDashboard } from "@/lib/dashboard/aggregations";
import { resolveRoleAndUnit } from "@/lib/dashboard/role";
import { signOutAction } from "./actions";
import { DashboardClient } from "./dashboard-client";

type Search = { [key: string]: string | string[] | undefined };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;
  const showWelcome = params.welcome === "1";

  const jar = await cookies();
  const keepSignedIn = jar.get("absens_keep_signed_in")?.value === "1";
  const loginAtRaw = jar.get("absens_login_at")?.value;
  const loginAt = loginAtRaw ? Number(loginAtRaw) : null;

  // CA07 — após ativação, busca município do perfil para o banner de boas-vindas.
  let welcomeProfile: {
    primeiroNome: string | null;
    municipio: string | null;
  } | null = null;
  if (showWelcome) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("nome_completo, municipios:municipio_id ( nome, uf )")
      .eq("id", user.id)
      .maybeSingle<{
        nome_completo: string | null;
        municipios: { nome: string; uf: string } | null;
      }>();
    welcomeProfile = {
      primeiroNome:
        profile?.nome_completo?.trim().split(/\s+/)[0] ?? null,
      municipio: profile?.municipios
        ? `${profile.municipios.nome} — ${profile.municipios.uf}`
        : null,
    };
  }

  const { role, lockedUnitId } = resolveRoleAndUnit(user);
  const initialData = buildDashboard({
    period: 30,
    role,
    unitId: null,
    lockedUnitId,
  });

  const greetingName =
    (user.user_metadata?.full_name as string | undefined) ?? user.email ?? "gestor(a)";
  const roleLabel =
    role === "coordinator"
      ? "Coordenador(a) de Unidade"
      : "Secretário(a) Municipal";

  return (
    <>
      <SessionMonitor
        loginAt={Number.isFinite(loginAt) ? loginAt : null}
        keepSignedIn={keepSignedIn}
      />
      <main className="flex flex-1 flex-col bg-slate-50">
        <header className="border-b border-slate-200 bg-white print:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-sky-700">
                Absens
              </p>
              <h1 className="text-lg font-semibold text-slate-900">
                Dashboard · {initialData.municipality.name}/
                {initialData.municipality.uf}
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <nav aria-label="Navegação principal" className="hidden md:block">
                <Link
                  href="/dashboard/pacientes"
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
                >
                  Pacientes
                </Link>
              </nav>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-slate-900">
                  {greetingName}
                </p>
                <p className="text-xs text-slate-500">{roleLabel}</p>
              </div>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
                >
                  Sair
                </button>
              </form>
            </div>
          </div>
        </header>

        <PrintHeader
          municipality={`${initialData.municipality.name}/${initialData.municipality.uf}`}
        />

        <section className="mx-auto w-full max-w-7xl flex-1 px-6 py-8">
          {showWelcome && welcomeProfile?.municipio ? (
            <div
              role="status"
              className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 print:hidden"
            >
              <p className="font-semibold">
                Conta ativada com sucesso
                {welcomeProfile.primeiroNome
                  ? `, ${welcomeProfile.primeiroNome}`
                  : ""}!
              </p>
              <p className="mt-1">
                Você agora monitora os indicadores de absenteísmo do município
                de <strong>{welcomeProfile.municipio}</strong>.
              </p>
            </div>
          ) : null}
          <DashboardClient initialData={initialData} />
        </section>
      </main>
    </>
  );
}

// Cabeçalho do PDF (RF07) — visível apenas na impressão.
function PrintHeader({ municipality }: { municipality: string }) {
  const now = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
  return (
    <div className="hidden border-b border-slate-300 px-6 py-4 print:block">
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-700">
            Absens · Painel de Gestão Municipal
          </p>
          <h1 className="text-xl font-semibold text-slate-900">{municipality}</h1>
        </div>
        <p className="text-xs text-slate-600">Gerado em {now}</p>
      </div>
    </div>
  );
}
