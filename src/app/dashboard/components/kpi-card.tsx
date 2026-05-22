import type { KpiCard as KpiCardType } from "@/lib/dashboard/types";

function ArrowUp({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 13V3" />
      <path d="M3.5 7.5L8 3l4.5 4.5" />
    </svg>
  );
}

function ArrowDown({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 3v10" />
      <path d="M3.5 8.5L8 13l4.5-4.5" />
    </svg>
  );
}

export function KpiCard({ kpi }: { kpi: KpiCardType }) {
  const { delta, higherIsWorse } = kpi;

  // Pior = vermelho, melhor = verde, neutro = cinza.
  const isFlat = delta.direction === "flat";
  const isWorse =
    !isFlat &&
    ((delta.direction === "up" && higherIsWorse) ||
      (delta.direction === "down" && !higherIsWorse));

  const trendColor = isFlat
    ? "text-slate-500 bg-slate-100"
    : isWorse
      ? "text-red-700 bg-red-50"
      : "text-emerald-700 bg-emerald-50";

  const Arrow =
    delta.direction === "up" ? ArrowUp : delta.direction === "down" ? ArrowDown : null;

  const deltaLabel = isFlat
    ? "estável"
    : `${delta.value > 0 ? "+" : ""}${delta.value}${
        delta.unit === "pp" ? "pp" : "%"
      }`;

  const a11y = isFlat
    ? "Sem variação significativa em relação ao período anterior."
    : `Variação de ${delta.value > 0 ? "+" : ""}${delta.value}${
        delta.unit === "pp" ? " pontos percentuais" : "%"
      } em relação ao período anterior. ${
        isWorse ? "Piora." : "Melhora."
      }`;

  return (
    <article
      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      aria-label={`${kpi.label}: ${kpi.displayValue}. ${a11y}`}
    >
      <p className="text-sm font-medium text-slate-600">{kpi.label}</p>
      <div className="mt-3 flex items-baseline gap-3">
        <span className="text-3xl font-semibold tracking-tight text-slate-900">
          {kpi.displayValue}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${trendColor}`}
        >
          {Arrow ? <Arrow className="h-3 w-3" /> : null}
          {deltaLabel}
        </span>
      </div>
      {kpi.subValue ? (
        <p className="mt-2 text-xs text-slate-500">{kpi.subValue}</p>
      ) : (
        <p className="mt-2 text-xs text-slate-400">vs. período anterior</p>
      )}
    </article>
  );
}
