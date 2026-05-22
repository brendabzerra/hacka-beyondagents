import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";

type Search = { [key: string]: string | string[] | undefined };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  const notice = typeof params.notice === "string" ? params.notice : undefined;

  return (
    <main className="flex flex-1 items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <header className="mb-8 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-sky-700">
            Absens
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">
            Painel de Gestão Municipal
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Acesse com suas credenciais institucionais para monitorar
            indicadores de absenteísmo do seu município.
          </p>
        </header>

        <LoginForm notice={notice} />

        <p className="mt-8 text-center text-xs text-slate-500">
          Problemas para acessar? Fale com o Diretor de TI da sua prefeitura.
        </p>
      </div>
    </main>
  );
}
