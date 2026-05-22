"use client";

import { useEffect, useState } from "react";

function relativeMinutes(updatedAt: string, now: number): string {
  const diffMs = now - new Date(updatedAt).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes <= 0) return "agora";
  if (minutes === 1) return "há 1 minuto";
  return `há ${minutes} minutos`;
}

export function LastUpdated({
  updatedAt,
  refreshing,
  onRefresh,
}: {
  updatedAt: string;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className="inline-flex items-center gap-2 text-xs text-slate-500"
      aria-live="polite"
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          refreshing ? "animate-pulse bg-sky-500" : "bg-emerald-500"
        }`}
        aria-hidden
      />
      {refreshing
        ? "Atualizando…"
        : `Atualizado ${relativeMinutes(updatedAt, now)}`}
      {onRefresh ? (
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="ml-1 text-sky-700 underline-offset-2 hover:underline focus:outline-none focus-visible:underline disabled:text-slate-400"
        >
          atualizar agora
        </button>
      ) : null}
    </div>
  );
}
