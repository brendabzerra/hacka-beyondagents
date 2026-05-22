import type { UnitRankingRow } from "@/lib/dashboard/types";

export function RankingTable({
  rows,
  onSelectUnit,
}: {
  rows: UnitRankingRow[];
  onSelectUnit?: (unitId: string) => void;
}) {
  const max = rows[0]?.absenteeismRate ?? 0;
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Top 5 unidades com maior taxa de falta
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Onde concentrar atenção primeiro. Ordenado pela taxa do período selecionado.
        </p>
      </header>

      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
            <th scope="col" className="w-10 px-5 py-2 font-medium">#</th>
            <th scope="col" className="px-2 py-2 font-medium">Unidade</th>
            <th scope="col" className="px-2 py-2 font-medium">Taxa</th>
            <th scope="col" className="px-2 py-2 font-medium">Agendadas</th>
            <th scope="col" className="px-5 py-2 text-right font-medium">Faltas</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const widthPct = max > 0 ? (row.absenteeismRate / max) * 100 : 0;
            return (
              <tr
                key={row.unitId}
                className="border-t border-slate-100 hover:bg-slate-50"
              >
                <td className="px-5 py-3 text-slate-500">{idx + 1}</td>
                <td className="px-2 py-3">
                  {onSelectUnit ? (
                    <button
                      type="button"
                      onClick={() => onSelectUnit(row.unitId)}
                      className="font-medium text-sky-700 underline-offset-4 hover:underline focus:outline-none focus-visible:underline focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
                    >
                      {row.unitName}
                    </button>
                  ) : (
                    <span className="font-medium text-slate-900">{row.unitName}</span>
                  )}
                </td>
                <td className="px-2 py-3">
                  <div className="flex items-center gap-2">
                    <span className="w-12 font-semibold tabular-nums text-slate-900">
                      {row.absenteeismRate.toFixed(1)}%
                    </span>
                    <div
                      className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"
                      aria-hidden
                    >
                      <div
                        className="h-full rounded-full bg-red-500/80"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="px-2 py-3 tabular-nums text-slate-700">
                  {row.scheduled.toLocaleString("pt-BR")}
                </td>
                <td className="px-5 py-3 text-right tabular-nums text-slate-700">
                  {row.missed.toLocaleString("pt-BR")}
                </td>
              </tr>
            );
          })}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-5 py-6 text-center text-sm text-slate-500">
                Sem unidades a listar no período.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
