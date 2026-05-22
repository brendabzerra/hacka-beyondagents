import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ResendVerification } from "./resend-form";

export const dynamic = "force-dynamic";

type Search = { [key: string]: string | string[] | undefined };

export default async function CheckEmailPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Se já está autenticado, não faz sentido ficar nesta tela.
  if (user) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const notice = typeof params.notice === "string" ? params.notice : undefined;
  const linkExpired = notice === "link-expired";

  const jar = await cookies();
  const pendingEmail = jar.get("absens_pending_signup")?.value ?? "";

  return (
    <main className="flex flex-1 items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <header className="mb-8 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-sky-700">
            Absens
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">
            {linkExpired ? "Link expirado" : "Verifique seu e-mail"}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {linkExpired ? (
              <>
                O link de ativação expirou ou já foi utilizado. Solicite um
                novo e-mail abaixo — o novo link tem validade de 24 horas.
              </>
            ) : (
              <>
                Enviamos um link de ativação
                {pendingEmail ? " para " : "."}
                {pendingEmail ? <strong>{pendingEmail}</strong> : null}.
                Clique no link para ativar sua conta. O link é válido por
                24 horas.
              </>
            )}
          </p>
        </header>

        {linkExpired ? (
          <div
            role="status"
            className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          >
            Nenhuma conta nova foi criada — apenas o link expirou.
          </div>
        ) : null}

        <ResendVerification defaultEmail={pendingEmail} />

        <p className="mt-8 text-center text-sm text-slate-700">
          Já ativei a conta —{" "}
          <Link
            href="/login"
            className="font-medium text-sky-700 underline-offset-4 hover:underline focus:outline-none focus-visible:underline focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
          >
            ir para o login
          </Link>
        </p>
      </div>
    </main>
  );
}
