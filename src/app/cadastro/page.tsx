import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SignUpForm } from "./signup-form";

export const dynamic = "force-dynamic";

export default async function CadastroPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Se já está autenticado, leva direto para o dashboard.
  if (user) {
    redirect("/dashboard");
  }

  // Carrega lista de municípios e unidades para a seleção do formulário.
  // A leitura é pública (anon) por design — o gestor ainda não tem sessão.
  const [{ data: municipios }, { data: unidades }] = await Promise.all([
    supabase
      .from("municipios")
      .select("id, nome, uf")
      .eq("ativo", true)
      .order("nome", { ascending: true }),
    supabase
      .from("unidades_saude")
      .select("id, nome, tipo, municipio_id")
      .eq("ativo", true)
      .order("nome", { ascending: true }),
  ]);

  return (
    <main className="flex flex-1 items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-2xl">
        <header className="mb-8 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-sky-700">
            Absens
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">
            Criar acesso de gestor municipal
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Seu município já foi habilitado pelo CS da Beyond. Conclua o
            cadastro para começar a monitorar os indicadores de absenteísmo.
          </p>
        </header>

        <SignUpForm
          municipios={municipios ?? []}
          unidades={unidades ?? []}
        />

        <p className="mt-8 text-center text-sm text-slate-700">
          Já tenho conta —{" "}
          <Link
            href="/login"
            className="font-medium text-sky-700 underline-offset-4 hover:underline focus:outline-none focus-visible:underline focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
          >
            fazer login
          </Link>
        </p>
      </div>
    </main>
  );
}
