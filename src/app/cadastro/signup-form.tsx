"use client";

import {
  useActionState,
  useId,
  useMemo,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  signUpAction,
  signUpInitialState,
  type SignUpState,
} from "./actions";
import {
  PASSWORD_RULES,
  PRIVACY_URL,
  SPECIAL_CHAR_REGEX,
  TERMS_URL,
} from "./constants";

type Municipio = { id: string; nome: string; uf: string };
type Unidade = {
  id: string;
  nome: string;
  tipo: string;
  municipio_id: string;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Criterion = {
  id: string;
  label: string;
  test: (pw: string) => boolean;
};

const CRITERIA: Criterion[] = [
  {
    id: "length",
    label: `Mínimo ${PASSWORD_RULES.minLength} caracteres`,
    test: (pw) => pw.length >= PASSWORD_RULES.minLength,
  },
  {
    id: "uppercase",
    label: "Uma letra maiúscula",
    test: (pw) => /[A-Z]/.test(pw),
  },
  {
    id: "number",
    label: "Um número",
    test: (pw) => /[0-9]/.test(pw),
  },
  {
    id: "special",
    label: "Um caractere especial (!@#$…)",
    test: (pw) => SPECIAL_CHAR_REGEX.test(pw),
  },
];

export function SignUpForm({
  municipios,
  unidades,
}: {
  municipios: Municipio[];
  unidades: Unidade[];
}) {
  const router = useRouter();
  const nomeId = useId();
  const emailId = useId();
  const telefoneId = useId();
  const cargoId = useId();
  const municipioId = useId();
  const unidadeId = useId();
  const papelGroupId = useId();
  const passwordId = useId();
  const confirmId = useId();
  const termosId = useId();
  const errorId = useId();
  const strengthId = useId();

  const [nomeCompleto, setNomeCompleto] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [cargo, setCargo] = useState("");
  const [papel, setPapel] = useState<"secretario" | "coordenador">(
    "secretario",
  );
  const [municipio, setMunicipio] = useState("");
  const [unidade, setUnidade] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [aceitouTermos, setAceitouTermos] = useState(false);

  const [state, formAction] = useActionState<SignUpState, FormData>(
    signUpAction,
    signUpInitialState,
  );
  const [isPending, startTransition] = useTransition();

  const unidadesDoMunicipio = useMemo(
    () => unidades.filter((u) => u.municipio_id === municipio),
    [unidades, municipio],
  );

  const criteriaStatus = useMemo(
    () => CRITERIA.map((c) => ({ ...c, ok: c.test(password) })),
    [password],
  );

  const allCriteriaOk = criteriaStatus.every((c) => c.ok);
  const passwordsMatch = password.length > 0 && password === confirm;

  const canSubmit = useMemo(() => {
    if (isPending) return false;
    if (!nomeCompleto.trim()) return false;
    if (!EMAIL_REGEX.test(email.trim())) return false;
    if (!cargo.trim()) return false;
    if (!municipio) return false;
    if (papel === "coordenador" && !unidade) return false;
    if (!allCriteriaOk) return false;
    if (!passwordsMatch) return false;
    if (!aceitouTermos) return false;
    return true;
  }, [
    isPending,
    nomeCompleto,
    email,
    cargo,
    municipio,
    papel,
    unidade,
    allCriteriaOk,
    passwordsMatch,
    aceitouTermos,
  ]);

  if (state.status === "submitted") {
    // RF07/RF08 — após envio, redireciona à tela de "verifique seu e-mail".
    router.push("/cadastro/check-email");
  }

  const handleSubmit = (formData: FormData) => {
    formData.set("aceitou_termos", aceitouTermos ? "1" : "0");
    startTransition(() => formAction(formData));
  };

  const formError =
    state.status === "error"
      ? state.message
      : state.status === "duplicate"
        ? null // tratado em bloco próprio com CTA
        : null;

  const fieldError = (field: string) =>
    state.status === "error" && state.field === field ? state.message : null;

  return (
    <form
      action={handleSubmit}
      noValidate
      aria-describedby={formError ? errorId : undefined}
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      {state.status === "duplicate" ? (
        <div
          role="alert"
          className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <p>
            Este e-mail já está cadastrado no Absens.
          </p>
          <Link
            href="/login"
            className="mt-1 inline-block font-semibold text-amber-900 underline underline-offset-4"
          >
            Já tenho conta — fazer login
          </Link>
        </div>
      ) : null}

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold text-slate-900">
          Seus dados
        </legend>

        <div>
          <label
            htmlFor={nomeId}
            className="block text-sm font-medium text-slate-900"
          >
            Nome completo
          </label>
          <input
            id={nomeId}
            name="nome_completo"
            type="text"
            autoComplete="name"
            required
            value={nomeCompleto}
            onChange={(e) => setNomeCompleto(e.target.value)}
            aria-invalid={fieldError("nome_completo") ? true : undefined}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/30"
          />
          {fieldError("nome_completo") ? (
            <p role="alert" className="mt-1 text-sm text-red-700">
              {fieldError("nome_completo")}
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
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
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={fieldError("email") ? true : undefined}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/30"
            />
            {fieldError("email") ? (
              <p role="alert" className="mt-1 text-sm text-red-700">
                {fieldError("email")}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor={telefoneId}
              className="block text-sm font-medium text-slate-900"
            >
              Telefone <span className="text-slate-500">(opcional)</span>
            </label>
            <input
              id={telefoneId}
              name="telefone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(11) 99999-0000"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={cargoId}
            className="block text-sm font-medium text-slate-900"
          >
            Cargo
          </label>
          <input
            id={cargoId}
            name="cargo"
            type="text"
            placeholder="Ex.: Secretário Municipal de Saúde"
            required
            value={cargo}
            onChange={(e) => setCargo(e.target.value)}
            aria-invalid={fieldError("cargo") ? true : undefined}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/30"
          />
          {fieldError("cargo") ? (
            <p role="alert" className="mt-1 text-sm text-red-700">
              {fieldError("cargo")}
            </p>
          ) : null}
        </div>
      </fieldset>

      <fieldset
        className="space-y-4"
        aria-describedby={fieldError("municipio_id") ? `${municipioId}-err` : undefined}
      >
        <legend className="text-sm font-semibold text-slate-900">
          Município e escopo
        </legend>

        <div>
          <label
            htmlFor={municipioId}
            className="block text-sm font-medium text-slate-900"
          >
            Município
          </label>
          <select
            id={municipioId}
            name="municipio_id"
            required
            value={municipio}
            onChange={(e) => {
              setMunicipio(e.target.value);
              setUnidade("");
            }}
            aria-invalid={fieldError("municipio_id") ? true : undefined}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/30"
          >
            <option value="">Selecione…</option>
            {municipios.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome} — {m.uf}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-600">
            Não encontrou seu município? Fale com o CS da Beyond para
            habilitá-lo.
          </p>
          {fieldError("municipio_id") ? (
            <p
              id={`${municipioId}-err`}
              role="alert"
              className="mt-1 text-sm text-red-700"
            >
              {fieldError("municipio_id")}
            </p>
          ) : null}
        </div>

        <div role="radiogroup" aria-labelledby={papelGroupId}>
          <p
            id={papelGroupId}
            className="block text-sm font-medium text-slate-900"
          >
            Perfil de acesso
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 transition ${
                papel === "secretario"
                  ? "border-sky-600 bg-sky-50"
                  : "border-slate-300 bg-white hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="papel"
                value="secretario"
                checked={papel === "secretario"}
                onChange={() => setPapel("secretario")}
                className="mt-1 h-4 w-4 text-sky-600 focus:ring-2 focus:ring-sky-600/40"
              />
              <span className="text-sm">
                <span className="block font-medium text-slate-900">
                  Secretário
                </span>
                <span className="block text-slate-600">
                  Visão completa do município.
                </span>
              </span>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 transition ${
                papel === "coordenador"
                  ? "border-sky-600 bg-sky-50"
                  : "border-slate-300 bg-white hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="papel"
                value="coordenador"
                checked={papel === "coordenador"}
                onChange={() => setPapel("coordenador")}
                className="mt-1 h-4 w-4 text-sky-600 focus:ring-2 focus:ring-sky-600/40"
              />
              <span className="text-sm">
                <span className="block font-medium text-slate-900">
                  Coordenador de Unidade
                </span>
                <span className="block text-slate-600">
                  Visão restrita à unidade vinculada.
                </span>
              </span>
            </label>
          </div>
        </div>

        {papel === "coordenador" ? (
          <div>
            <label
              htmlFor={unidadeId}
              className="block text-sm font-medium text-slate-900"
            >
              Unidade de saúde
            </label>
            <select
              id={unidadeId}
              name="unidade_id"
              required
              value={unidade}
              onChange={(e) => setUnidade(e.target.value)}
              disabled={!municipio}
              aria-invalid={fieldError("unidade_id") ? true : undefined}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/30 disabled:bg-slate-100 disabled:text-slate-500"
            >
              <option value="">
                {municipio
                  ? "Selecione…"
                  : "Selecione um município primeiro"}
              </option>
              {unidadesDoMunicipio.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </select>
            {fieldError("unidade_id") ? (
              <p role="alert" className="mt-1 text-sm text-red-700">
                {fieldError("unidade_id")}
              </p>
            ) : null}
          </div>
        ) : null}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold text-slate-900">Senha</legend>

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
            autoComplete="new-password"
            required
            minLength={PASSWORD_RULES.minLength}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby={strengthId}
            aria-invalid={fieldError("password") ? true : undefined}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/30"
          />
          {/* RF05 / CA02 — indicador de força em tempo real */}
          <ul id={strengthId} className="mt-2 grid gap-1 sm:grid-cols-2">
            {criteriaStatus.map((c) => (
              <li
                key={c.id}
                className={`flex items-center gap-2 text-xs ${
                  c.ok ? "text-emerald-700" : "text-slate-600"
                }`}
              >
                <span aria-hidden className="inline-block w-4 text-center">
                  {c.ok ? "✓" : "○"}
                </span>
                <span>
                  {c.label}
                  <span className="sr-only">
                    {" "}
                    — {c.ok ? "atendido" : "pendente"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {fieldError("password") ? (
            <p role="alert" className="mt-1 text-sm text-red-700">
              {fieldError("password")}
            </p>
          ) : null}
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
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_RULES.minLength}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-invalid={
              confirm.length > 0 && !passwordsMatch
                ? true
                : fieldError("confirm_password")
                  ? true
                  : undefined
            }
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/30"
          />
          {confirm.length > 0 && !passwordsMatch ? (
            <p role="alert" className="mt-1 text-sm text-red-700">
              As senhas não coincidem.
            </p>
          ) : fieldError("confirm_password") ? (
            <p role="alert" className="mt-1 text-sm text-red-700">
              {fieldError("confirm_password")}
            </p>
          ) : null}
        </div>
      </fieldset>

      <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
        <label htmlFor={termosId} className="flex items-start gap-2 text-sm">
          <input
            id={termosId}
            type="checkbox"
            name="aceitou_termos_ui"
            checked={aceitouTermos}
            onChange={(e) => setAceitouTermos(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-400 text-sky-600 focus:ring-2 focus:ring-sky-600/40"
          />
          <span className="text-slate-800">
            Li e concordo com os{" "}
            <a
              href={TERMS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-sky-700 underline underline-offset-4"
            >
              Termos de Uso
            </a>{" "}
            e a{" "}
            <a
              href={PRIVACY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-sky-700 underline underline-offset-4"
            >
              Política de Privacidade
            </a>{" "}
            (LGPD).
          </span>
        </label>
        {fieldError("aceitou_termos") ? (
          <p role="alert" className="mt-1 text-sm text-red-700">
            {fieldError("aceitou_termos")}
          </p>
        ) : null}
      </div>

      {formError ? (
        <p
          id={errorId}
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {formError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!canSubmit}
        aria-disabled={!canSubmit}
        className="inline-flex w-full items-center justify-center rounded-md bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {isPending ? "Enviando…" : "Criar conta"}
      </button>
    </form>
  );
}
