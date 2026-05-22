import Link from "next/link";
import { TERMS_VERSION } from "@/app/cadastro/constants";

export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 justify-center bg-slate-50 px-4 py-12">
      <article className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <header className="mb-8 border-b border-slate-200 pb-4">
          <Link
            href="/cadastro"
            className="text-xs font-semibold uppercase tracking-widest text-sky-700 hover:underline"
          >
            ← Voltar ao cadastro
          </Link>
          <p className="mt-4 text-xs text-slate-500">
            Versão vigente: <strong>{TERMS_VERSION}</strong>
          </p>
        </header>
        <div className="prose prose-slate max-w-none text-sm leading-6 text-slate-800">
          {children}
        </div>
      </article>
    </main>
  );
}
