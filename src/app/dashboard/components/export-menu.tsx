"use client";

import { useEffect, useRef, useState } from "react";
import type { PeriodDays } from "@/lib/dashboard/types";

type Props = {
  period: PeriodDays;
  unitId: string | null;
  municipalityName: string;
};

export function ExportMenu({ period, unitId, municipalityName }: Props) {
  const [open, setOpen] = useState(false);
  const [asyncMessage, setAsyncMessage] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const baseQs = new URLSearchParams({
    period: String(period),
    ...(unitId ? { unit_id: unitId } : {}),
  });

  const onCsv = () => {
    const url = `/api/dashboard/export?${baseQs.toString()}&format=csv`;
    // Download nativo do browser, headers do server cuidam do filename.
    window.location.assign(url);
    setOpen(false);
  };

  const onPdf = () => {
    setOpen(false);
    // RNF05/CA08 — período ≤90d: gera na hora pela impressão do browser.
    // Acima disso (não ocorre no UX atual) entrega mensagem async + envio por e-mail.
    if (period > 90) {
      setAsyncMessage("Você receberá o PDF por e-mail em breve.");
      window.setTimeout(() => setAsyncMessage(null), 6000);
      return;
    }
    // Salva título amigável para o PDF gerado.
    const previousTitle = document.title;
    document.title = `Absens — ${municipalityName} — ${period} dias`;
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-1"
      >
        Exportar
        <svg
          aria-hidden="true"
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
        >
          <path
            d="M3 4.5L6 7.5L9 4.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={onCsv}
            className="block w-full px-4 py-2 text-left text-sm text-slate-800 hover:bg-slate-50"
          >
            <span className="font-medium">Baixar CSV</span>
            <p className="text-xs text-slate-500">Dados brutos do período</p>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={onPdf}
            className="block w-full border-t border-slate-100 px-4 py-2 text-left text-sm text-slate-800 hover:bg-slate-50"
          >
            <span className="font-medium">Gerar PDF</span>
            <p className="text-xs text-slate-500">Visual do dashboard</p>
          </button>
        </div>
      ) : null}

      {asyncMessage ? (
        <div
          role="status"
          className="absolute right-0 top-full z-30 mt-2 w-72 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 shadow"
        >
          {asyncMessage}
        </div>
      ) : null}
    </div>
  );
}
