"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type { DashboardData, PeriodDays } from "@/lib/dashboard/types";
import { PeriodSelector } from "./components/period-selector";
import { UnitFilter } from "./components/unit-filter";
import { KpiCard } from "./components/kpi-card";
import { LineChart } from "./components/line-chart";
import { RankingTable } from "./components/ranking-table";
import { ActivityFeed } from "./components/activity-feed";
import { ExportMenu } from "./components/export-menu";
import { LastUpdated } from "./components/last-updated";
import { EmptyState } from "./components/empty-state";
import { KpiSkeletonGrid, PanelSkeleton } from "./components/skeleton";

const REFRESH_INTERVAL_MS = 1000 * 60 * 15; // RF09

function periodLabel(period: PeriodDays): string {
  return period === 7 ? "7 dias" : period === 30 ? "30 dias" : "90 dias";
}

function buildQs(period: PeriodDays, unitId: string | null): string {
  const qs = new URLSearchParams({ period: String(period) });
  if (unitId) qs.set("unit_id", unitId);
  return qs.toString();
}

export function DashboardClient({ initialData }: { initialData: DashboardData }) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [period, setPeriod] = useState<PeriodDays>(initialData.period);
  const [unitId, setUnitId] = useState<string | null>(initialData.appliedUnitId);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const abortRef = useRef<AbortController | null>(null);

  const fetchData = useCallback(
    async (nextPeriod: PeriodDays, nextUnitId: string | null) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setRefreshing(true);
      setError(null);
      try {
        const res = await fetch(`/api/dashboard?${buildQs(nextPeriod, nextUnitId)}`, {
          signal: ctrl.signal,
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const next = (await res.json()) as DashboardData;
        startTransition(() => setData(next));
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        setError("Não foi possível atualizar agora. Tentaremos novamente em instantes.");
      } finally {
        if (!ctrl.signal.aborted) setRefreshing(false);
      }
    },
    [],
  );

  // CA03 — período altera todos os elementos simultaneamente.
  const onPeriodChange = (next: PeriodDays) => {
    setPeriod(next);
    void fetchData(next, unitId);
  };

  const onUnitChange = (next: string | null) => {
    setUnitId(next);
    void fetchData(period, next);
  };

  // RF09 — refresh automático a cada 15 minutos sem reload, e quando a aba volta ao foco.
  useEffect(() => {
    const tick = window.setInterval(() => {
      void fetchData(period, unitId);
    }, REFRESH_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void fetchData(period, unitId);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchData, period, unitId]);

  const periodText = periodLabel(period);
  const showRanking = data.ranking !== null; // CA06 — oculta com filtro de unidade.

  return (
    <div className="space-y-6">
      {/* Controles */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <PeriodSelector
            value={period}
            onChange={onPeriodChange}
            disabled={refreshing}
          />
          <UnitFilter
            units={data.units}
            value={unitId}
            onChange={onUnitChange}
            locked={data.role === "coordinator"}
            disabled={refreshing}
          />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <LastUpdated
            updatedAt={data.lastUpdatedAt}
            refreshing={refreshing}
            onRefresh={() => void fetchData(period, unitId)}
          />
          <ExportMenu
            period={period}
            unitId={unitId}
            municipalityName={data.municipality.name}
          />
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 print:hidden"
        >
          {error}
        </div>
      ) : null}

      {data.empty ? (
        <EmptyState municipalityName={data.municipality.name} />
      ) : (
        <>
          {/* KPIs */}
          {refreshing && data.kpis.length === 0 ? (
            <KpiSkeletonGrid />
          ) : (
            <section
              aria-label="Indicadores-chave"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              {data.kpis.map((kpi) => (
                <KpiCard key={kpi.key} kpi={kpi} />
              ))}
            </section>
          )}

          {/* Gráfico + Atividade */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section
              aria-label={`Evolução diária da taxa de absenteísmo nos últimos ${periodText}`}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2"
            >
              <header className="flex items-baseline justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Evolução da taxa de absenteísmo
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Últimos {periodText} · {data.municipality.name}/{data.municipality.uf}
                  </p>
                </div>
              </header>
              <div className="mt-4">
                {refreshing && data.timeseries.length === 0 ? (
                  <PanelSkeleton heightClass="h-64" />
                ) : (
                  <LineChart
                    data={data.timeseries}
                    ariaLabel={chartA11yLabel(data.timeseries, periodText)}
                  />
                )}
              </div>
            </section>

            <div className="lg:col-span-1">
              <ActivityFeed events={data.activity} />
            </div>
          </div>

          {/* Ranking — oculto quando há filtro de unidade (CA06) */}
          {showRanking && data.ranking ? (
            <RankingTable
              rows={data.ranking}
              onSelectUnit={(id) => onUnitChange(id)}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

// RNF04 — descrição textual alternativa do gráfico para acessibilidade.
function chartA11yLabel(
  data: { date: string; rate: number }[],
  periodText: string,
): string {
  if (data.length === 0) return "Gráfico sem dados.";
  const first = data[0];
  const last = data[data.length - 1];
  const avg = data.reduce((acc, p) => acc + p.rate, 0) / data.length;
  const max = data.reduce((m, p) => (p.rate > m.rate ? p : m), data[0]);
  return (
    `Evolução diária da taxa de absenteísmo nos últimos ${periodText}. ` +
    `Iniciou em ${first.rate.toFixed(1)}% (${first.date}) e terminou em ${last.rate.toFixed(1)}% (${last.date}). ` +
    `Média do período: ${avg.toFixed(1)}%. Pico de ${max.rate.toFixed(1)}% em ${max.date}.`
  );
}
