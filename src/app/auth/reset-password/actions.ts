"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ResetState =
  | { status: "idle" }
  | { status: "error"; message: string };

export async function updatePasswordAction(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 8) {
    return {
      status: "error",
      message: "Sua senha precisa ter pelo menos 8 caracteres.",
    };
  }
  if (password !== confirm) {
    return { status: "error", message: "As senhas não coincidem." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return {
      status: "error",
      message: "Não foi possível atualizar a senha. Solicite um novo link.",
    };
  }

  await supabase.auth.signOut();
  redirect("/login?notice=password-updated");
}
