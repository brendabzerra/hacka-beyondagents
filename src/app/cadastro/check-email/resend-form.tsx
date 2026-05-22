"use client";

import { useActionState, useId, useState, useTransition } from "react";
import {
  resendInitialState,
  resendVerificationAction,
  type ResendState,
} from "../actions";

export function ResendVerification({
  defaultEmail,
}: {
  defaultEmail: string;
}) {
  const emailId = useId();
  const errorId = useId();

  const [email, setEmail] = useState(defaultEmail);

  const [state, formAction] = useActionState<ResendState, FormData>(
    resendVerificationAction,
    resendInitialState,
  );
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    startTransition(() => formAction(formData));
  };

  return (
    <form
      action={handleSubmit}
      noValidate
      aria-describedby={state.status === "error" ? errorId : undefined}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div>
        <label
          htmlFor={emailId}
          className="block text-sm font-medium text-slate-900"
        >
          E-mail cadastrado
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="mt-4 inline-flex w-full items-center justify-center rounded-md border border-sky-700 bg-white px-4 py-2.5 text-sm font-semibold text-sky-700 shadow-sm transition hover:bg-sky-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-500"
      >
        {isPending ? "Enviando…" : "Reenviar e-mail de verificação"}
      </button>

      {state.status === "sent" ? (
        <p role="status" className="mt-3 text-center text-sm text-emerald-700">
          Se este e-mail estiver pendente de verificação, enviaremos um novo
          link em até 2 minutos.
        </p>
      ) : null}
      {state.status === "error" ? (
        <p
          id={errorId}
          role="alert"
          className="mt-3 text-center text-sm text-red-700"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
