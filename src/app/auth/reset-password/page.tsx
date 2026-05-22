import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ResetPasswordForm } from "./reset-password-form";

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Sem sessão de recovery (gerada pelo callback) — link inválido/expirado.
  if (!user) {
    redirect("/login?notice=reset-expired");
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <header className="mb-8 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-sky-700">
            Absens
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">
            Definir nova senha
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Escolha uma senha forte. Após salvar, você fará login novamente.
          </p>
        </header>

        <ResetPasswordForm />
      </div>
    </main>
  );
}
