import {
  buildActivityFeed,
  buildSamples,
  daysAgo,
  isoDate,
  MUNICIPALITY,
  UNITS,
  UNIT_SUMMARIES,
  type DailyUnitSample,
} from "./mock-data";
import type {
  DashboardData,
  KpiCard,
  KpiDelta,
  PeriodDays,
  Role,
  TimeseriesPoint,
  UnitRankingRow,
} from "./types";

// Cache em módulo — em produção isso viria do DB; aqui mantém estabilidade entre requests.
let samplesCache: DailyUnitSample[] | null = null;
function getSamples(): DailyUnitSample[] {
  if (!samplesCache) samplesCache = buildSamples();
  return samplesCache;
}

function sliceByPeriod(
  samples: DailyUnitSample[],
  period: PeriodDays,
  offsetDays: number,
): DailyUnitSample[] {
  // Janela: [today - offsetDays - period + 1, today - offsetDays]
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const end = daysAgo(offsetDays, today);
  const start = daysAgo(offsetDays + period - 1, today);
  const startStr = isoDate(start);
  const endStr = isoDate(end);
  return samples.filter((s) => s.date >= startStr && s.date <= endStr);
}

function sum(samples: DailyUnitSample[], key: keyof DailyUnitSample): number {
  let total = 0;
  for (const s of samples) {
    const v = s[key];
    if (typeof v === "number") total += v;
  }
  return total;
}

function rate(missed: number, scheduled: number): number {
  if (scheduled <= 0) return 0;
  return (missed / scheduled) * 100;
}

function delta(current: number, previous: number, unit: "pp" | "percent"): KpiDelta {
  const diff = current - previous;
  let direction: KpiDelta["direction"] = "flat";
  // Pequenas variações são tratadas como "flat" para evitar ruído visual.
  const epsilon = unit === "pp" ? 0.1 : 0.5;
  if (diff > epsilon) direction = "up";
  else if (diff < -epsilon) direction = "down";

  if (unit === "pp") {
    return { value: Number(diff.toFixed(1)), unit, direction };
  }
  // Percentual relativo ao período anterior.
  const pct = previous === 0 ? 0 : (diff / previous) * 100;
  return { value: Number(pct.toFixed(1)), unit, direction };
}

function brl(n: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(n);
}

function pt(n: number): string {
  return new Intl.NumberFormat("pt-BR").format(n);
}

function buildKpis(
  current: DailyUnitSample[],
  previous: DailyUnitSample[],
): KpiCard[] {
  const curScheduled = sum(current, "scheduled");
  const curConfirmed = sum(current, "confirmed");
  const curMissed = sum(current, "missed");
  const curRecovered = sum(current, "recoveredSlots");
  const curRate = rate(curMissed, curScheduled);

  const prevScheduled = sum(previous, "scheduled");
  const prevConfirmed = sum(previous, "confirmed");
  const prevMissed = sum(previous, "missed");
  const prevRecovered = sum(previous, "recoveredSlots");
  const prevRate = rate(prevMissed, prevScheduled);

  const cost = MUNICIPALITY.averageAppointmentCostBRL;
  // Economia = vagas recuperadas × custo médio (consulta que teria sido perdida
  // foi reutilizada por outro paciente).
  const curSavings = curRecovered * cost;
  const prevSavings = prevRecovered * cost;

  const confirmationShare =
    curScheduled === 0 ? 0 : (curConfirmed / curScheduled) * 100;

  return [
    {
      key: "absenteeism_rate",
      label: "Taxa de absenteísmo",
      displayValue: `${curRate.toFixed(1)}%`,
      rawValue: Number(curRate.toFixed(2)),
      delta: delta(curRate, prevRate, "pp"),
      higherIsWorse: true,
    },
    {
      key: "confirmations",
      label: "Consultas confirmadas",
      displayValue: pt(curConfirmed),
      rawValue: curConfirmed,
      subValue: `${confirmationShare.toFixed(0)}% do total agendado`,
      delta: delta(curConfirmed, prevConfirmed, "percent"),
      higherIsWorse: false,
    },
    {
      key: "recovered_slots",
      label: "Vagas recuperadas",
      displayValue: pt(curRecovered),
      rawValue: curRecovered,
      delta: delta(curRecovered, prevRecovered, "percent"),
      higherIsWorse: false,
    },
    {
      key: "estimated_savings",
      label: "Economia estimada",
      displayValue: brl(curSavings),
      rawValue: Math.round(curSavings),
      subValue: `Custo médio ${brl(cost)} por consulta`,
      delta: delta(curSavings, prevSavings, "percent"),
      higherIsWorse: false,
    },
  ];
}

function buildTimeseries(samples: DailyUnitSample[]): TimeseriesPoint[] {
  // Agrupa por data, somando missed e scheduled para derivar rate.
  const byDate = new Map<string, { missed: number; scheduled: number }>();
  for (const s of samples) {
    const entry = byDate.get(s.date) ?? { missed: 0, scheduled: 0 };
    entry.missed += s.missed;
    entry.scheduled += s.scheduled;
    byDate.set(s.date, entry);
  }
  return Array.from(byDate.entries())
    .map(([date, { missed, scheduled }]) => ({
      date,
      rate: Number(rate(missed, scheduled).toFixed(2)),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function buildRanking(samples: DailyUnitSample[]): UnitRankingRow[] {
  const byUnit = new Map<string, { missed: number; scheduled: number }>();
  for (const s of samples) {
    const entry = byUnit.get(s.unitId) ?? { missed: 0, scheduled: 0 };
    entry.missed += s.missed;
    entry.scheduled += s.scheduled;
    byUnit.set(s.unitId, entry);
  }
  const rows: UnitRankingRow[] = [];
  for (const [unitId, { missed, scheduled }] of byUnit) {
    const unit = UNITS.find((u) => u.id === unitId);
    if (!unit) continue;
    rows.push({
      unitId,
      unitName: unit.name,
      absenteeismRate: Number(rate(missed, scheduled).toFixed(1)),
      scheduled,
      missed,
    });
  }
  // CA04 — empates ordenados alfabeticamente.
  rows.sort((a, b) => {
    if (b.absenteeismRate !== a.absenteeismRate) {
      return b.absenteeismRate - a.absenteeismRate;
    }
    return a.unitName.localeCompare(b.unitName, "pt-BR");
  });
  return rows.slice(0, 5);
}

export type BuildArgs = {
  period: PeriodDays;
  role: Role;
  // unidade do filtro (secretary) ou unidade fixa do coordenador
  unitId: string | null;
  // unidade vinculada ao coordenador (força isolamento — RNF06)
  lockedUnitId: string | null;
};

export function buildDashboard(args: BuildArgs): DashboardData {
  const { period, role, lockedUnitId } = args;
  // Coordenador ignora qualquer unitId requisitado e usa o seu próprio.
  const effectiveUnitId = role === "coordinator" ? lockedUnitId : args.unitId;

  const allSamples = getSamples();
  const scoped = effectiveUnitId
    ? allSamples.filter((s) => s.unitId === effectiveUnitId)
    : allSamples;

  const current = sliceByPeriod(scoped, period, 0);
  const previous = sliceByPeriod(scoped, period, period);

  const empty = current.length === 0 || sum(current, "scheduled") === 0;

  const kpis = buildKpis(current, previous);
  const timeseries = buildTimeseries(current);
  // CA06 — filtro por unidade ativo oculta ranking.
  const ranking = effectiveUnitId ? null : buildRanking(current);
  const activity = buildActivityFeed(effectiveUnitId);

  return {
    municipality: MUNICIPALITY,
    role,
    lockedUnitId: role === "coordinator" ? lockedUnitId : null,
    units:
      role === "coordinator" && lockedUnitId
        ? UNIT_SUMMARIES.filter((u) => u.id === lockedUnitId)
        : UNIT_SUMMARIES,
    period,
    appliedUnitId: effectiveUnitId,
    kpis,
    timeseries,
    ranking,
    activity,
    empty,
    lastUpdatedAt: new Date().toISOString(),
  };
}
