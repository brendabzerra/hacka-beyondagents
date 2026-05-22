"use client";

import { useEffect, useState } from "react";
import type { ActivityEvent } from "@/lib/dashboard/types";

function relativeTime(occurredAt: string, now: number): string {
  const diffMs = now - new Date(occurredAt).getTime();
  const seconds = Math.max(0, Math.floor(diffMs / 1000));
  if (seconds < 30) return "agora há pouco";
  if (seconds < 60) return `${seconds}s atrás`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min atrás`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h atrás`;
  const days = Math.floor(hours / 24);
  return `${days}d atrás`;
}

function KindBadge({ kind }: { kind: ActivityEvent["kind"] }) {
  const styles =
    kind === "confirmation"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : kind === "cancellation"
        ? "bg-amber-50 text-amber-800 ring-amber-200"
        : "bg-sky-50 text-sky-700 ring-sky-200";
  const label =
    kind === "confirmation"
      ? "Confirmação"
      : kind === "cancellation"
        ? "Cancelamento"
        : "Vaga recuperada";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${styles}`}
    >
      {label}
    </span>
  );
}

export function ActivityFeed({ events }: { events: ActivityEvent[] }) {
  // Re-renderiza a cada 30s só para atualizar os rótulos relativos sem chamar a API.
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section
      aria-label="Atividade recente"
      className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <header className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">Atividade recente</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Últimos 30 minutos. Mais novos no topo.
        </p>
      </header>
      <ol className="flex-1 divide-y divide-slate-100 overflow-y-auto">
        {events.length === 0 ? (
          <li className="px-5 py-10 text-center text-sm text-slate-500">
            Nenhuma atividade nos últimos 30 minutos.
          </li>
        ) : (
          events.map((evt) => (
            <li key={evt.id} className="px-5 py-3">
              <div className="flex items-start justify-between gap-2">
                <KindBadge kind={evt.kind} />
                <time
                  dateTime={evt.occurredAt}
                  className="text-[11px] tabular-nums text-slate-500"
                >
                  {relativeTime(evt.occurredAt, now)}
                </time>
              </div>
              <p className="mt-1.5 text-sm text-slate-900">
                <span className="font-medium">{evt.unitName}</span>
                <span className="text-slate-500"> · {evt.patientLabel}</span>
              </p>
            </li>
          ))
        )}
      </ol>
    </section>
  );
}
