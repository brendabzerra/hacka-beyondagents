"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { updatePasswordAction, type ResetState } from "./actions";

const initialState: ResetState = { status: "idle" };

export function ResetPasswordForm() {
  const passwordId = useId();
  const confirmId = useId();
  const errorId = useId();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const [state, formAction] = useActionState(updatePasswordAction, initialState);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    setLocalError(null);
    if (password.length < 8) {
      setLocalError("Sua senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    if (password !== confirm) {
      setLocalError("As senhas não coincidem.");
      return;
    }
    startTransition(() => formAction(formData));
  };

  const formError =
    localError ?? (state.status === "error" ? state.message : null);

  return (
    <form
      action={handleSubmit}
      noValidate
      aria-describedby={formError ? errorId : undefined}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="space-y-4">
        <div>
          <label
            htmlFor={passwordId}
            className="block text-sm font-medium text-slate-900"
          >
            Nova senha
          </label>
          <input
            id={passwordId}
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30"
          />
        </div>

        <div>
          <label
            htmlFor={confirmId}
            className="block text-sm font-medium text-slate-900"
          >
            Confirme a senha
          </label>
          <input
            id={confirmId}
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30"
          />
        </div>
      </div>

      {formError ? (
        <p
          id={errorId}
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {formError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="mt-6 inline-flex w-full items-center justify-center rounded-md bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {isPending ? "Salvando…" : "Salvar nova senha"}
      </button>
    </form>
  );
}
