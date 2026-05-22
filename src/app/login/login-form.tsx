"use client";

import {
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { signInAction, type SignInState } from "./actions";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const initialState: SignInState = { status: "idle" };

const NOTICE_MESSAGES: Record<string, string> = {
  expired: "Sua sessão expirou. Faça login novamente para continuar.",
  idle: "Você foi desconectado por inatividade. Faça login novamente.",
  "reset-sent":
    "Enviamos um e-mail com instruções para recuperar seu acesso. Verifique sua caixa de entrada.",
  "password-updated":
    "Senha atualizada com sucesso. Faça login com sua nova senha.",
  "reset-expired":
    "O link de recuperação expirou. Solicite um novo e-mail abaixo.",
};

export function LoginForm({ notice }: { notice?: string }) {
  const emailId = useId();
  const passwordId = useId();
  const rememberId = useId();
  const emailErrorId = useId();
  const passwordErrorId = useId();
  const formErrorId = useId();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);

  const [emailBlurError, setEmailBlurError] = useState<string | null>(null);
  const [passwordBlurError, setPasswordBlurError] = useState<string | null>(
    null,
  );

  const [state, formAction] = useActionState(signInAction, initialState);
  const [isPending, startTransition] = useTransition();

  const [resetEmailing, setResetEmailing] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

  const noticeMessage = notice ? NOTICE_MESSAGES[notice] : undefined;

  const canSubmit =
    email.trim().length > 0 && password.length > 0 && !isPending;

  const lockoutLabel = useLockoutCountdown(
    state.status === "locked" ? state.lockedUntil : null,
  );

  const handleSubmit = (formData: FormData) => {
    setEmailBlurError(null);
    setPasswordBlurError(null);
    formData.set("remember", remember ? "1" : "0");
    startTransition(() => formAction(formData));
  };

  const handleResetRequest = async () => {
    setResetMessage(null);
    setResetError(null);

    if (!EMAIL_REGEX.test(email.trim())) {
      setResetError(
        "Informe seu e-mail institucional no campo acima para receber o link de recuperação.",
      );
      return;
    }

    setResetEmailing(true);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!res.ok) {
        throw new Error("request failed");
      }
      setResetMessage(
        "Se este e-mail estiver cadastrado, enviaremos instruções de recuperação em até 2 minutos.",
      );
    } catch {
      setResetError(
        "Não foi possível enviar o e-mail agora. Tente novamente em instantes.",
      );
    } finally {
      setResetEmailing(false);
    }
  };

  const formError =
    state.status === "error"
      ? state.message
      : state.status === "locked"
        ? `Acesso bloqueado temporariamente. Tente novamente em ${lockoutLabel}.`
        : null;

  return (
    <form
      action={handleSubmit}
      noValidate
      aria-describedby={formError ? formErrorId : undefined}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      {noticeMessage ? (
        <div
          role="status"
          className="mb-4 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900"
        >
          {noticeMessage}
        </div>
      ) : null}

      <div className="space-y-4">
        <div>
          <label
            htmlFor={emailId}
            className="block text-sm font-medium text-slate-900"
          >
            E-mail institucional
          </label>
          <input
            id={emailId}
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailBlurError) setEmailBlurError(null);
            }}
            onBlur={(e) => {
              const value = e.target.value.trim();
              if (value.length === 0) {
                setEmailBlurError("Informe seu e-mail institucional.");
              } else if (!EMAIL_REGEX.test(value)) {
                setEmailBlurError("E-mail inválido. Verifique o formato.");
              } else {
                setEmailBlurError(null);
              }
            }}
            aria-invalid={emailBlurError ? true : undefined}
            aria-describedby={emailBlurError ? emailErrorId : undefined}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/30"
          />
          {emailBlurError ? (
            <p
              id={emailErrorId}
              role="alert"
              className="mt-1 text-sm text-red-700"
            >
              {emailBlurError}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor={passwordId}
            className="block text-sm font-medium text-slate-900"
          >
            Senha
          </label>
          <input
            id={passwordId}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (passwordBlurError) setPasswordBlurError(null);
            }}
            onBlur={(e) => {
              if (e.target.value.length === 0) {
                setPasswordBlurError("Informe sua senha.");
              } else {
                setPasswordBlurError(null);
              }
            }}
            aria-invalid={passwordBlurError ? true : undefined}
            aria-describedby={
              passwordBlurError ? passwordErrorId : undefined
            }
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/30"
          />
          {passwordBlurError ? (
            <p
              id={passwordErrorId}
              role="alert"
              className="mt-1 text-sm text-red-700"
            >
              {passwordBlurError}
            </p>
          ) : null}
        </div>

        <div className="flex items-center">
          <input
            id={rememberId}
            name="remember-ui"
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-slate-400 text-sky-600 focus:ring-2 focus:ring-sky-600/40"
          />
          <label
            htmlFor={rememberId}
            className="ml-2 text-sm text-slate-800"
          >
            Manter-me conectado por 30 dias
          </label>
        </div>
      </div>

      {formError ? (
        <p
          id={formErrorId}
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {formError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!canSubmit || state.status === "locked"}
        aria-disabled={!canSubmit || state.status === "locked"}
        className="mt-6 inline-flex w-full items-center justify-center rounded-md bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {isPending ? "Entrando…" : "Entrar"}
      </button>

      <div className="mt-4 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={handleResetRequest}
          disabled={resetEmailing}
          className="text-sm font-medium text-sky-700 underline-offset-4 hover:underline focus:outline-none focus-visible:underline focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:text-slate-400"
        >
          {resetEmailing ? "Enviando…" : "Esqueci meu acesso"}
        </button>
        <Link
          href="/login"
          className="sr-only"
          aria-hidden
          tabIndex={-1}
        >
          Recarregar tela de login
        </Link>
        {resetMessage ? (
          <p role="status" className="text-center text-xs text-emerald-700">
            {resetMessage}
          </p>
        ) : null}
        {resetError ? (
          <p role="alert" className="text-center text-xs text-red-700">
            {resetError}
          </p>
        ) : null}
      </div>

      <p className="mt-6 border-t border-slate-200 pt-4 text-center text-sm text-slate-700">
        Não tenho conta —{" "}
        <Link
          href="/cadastro"
          className="font-medium text-sky-700 underline-offset-4 hover:underline focus:outline-none focus-visible:underline focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
        >
          criar acesso de gestor municipal
        </Link>
      </p>
    </form>
  );
}

function useLockoutCountdown(lockedUntil: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!lockedUntil) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [lockedUntil]);

  if (!lockedUntil) return "";

  const remainingMs = Math.max(0, new Date(lockedUntil).getTime() - now);
  const minutes = Math.floor(remainingMs / 60000);
  const seconds = Math.floor((remainingMs % 60000) / 1000);
  return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
}
