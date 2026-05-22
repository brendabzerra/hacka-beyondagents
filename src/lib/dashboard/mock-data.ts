import type {
  ActivityEvent,
  ActivityKind,
  Municipality,
  UnitSummary,
} from "./types";

// Mulberry32 — RNG determinístico por seed; mantém valores estáveis entre
// refreshes para que o dashboard pareça "vivo" sem mudar arbitrariamente.
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(...parts: (string | number)[]): number {
  let h = 2166136261;
  for (const p of parts) {
    const s = String(p);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return h >>> 0;
}

export const MUNICIPALITY: Municipality = {
  id: "muni-sao-jose",
  name: "São José dos Campos",
  uf: "SP",
  averageAppointmentCostBRL: 87.5,
};

export const UNITS: (UnitSummary & {
  baselineRate: number; // taxa-base de absenteísmo da unidade (%)
  dailyScheduled: number; // volume médio de consultas/dia
})[] = [
  { id: "u-centro", name: "UBS Centro", baselineRate: 21.5, dailyScheduled: 84 },
  { id: "u-vila-nova", name: "UBS Vila Nova", baselineRate: 28.1, dailyScheduled: 62 },
  { id: "u-jardim", name: "UBS Jardim das Flores", baselineRate: 18.4, dailyScheduled: 71 },
  { id: "u-norte", name: "UBS Zona Norte", baselineRate: 31.7, dailyScheduled: 95 },
  { id: "u-sul", name: "UBS Zona Sul", baselineRate: 16.9, dailyScheduled: 58 },
  { id: "u-leste", name: "UBS Zona Leste", baselineRate: 24.3, dailyScheduled: 73 },
  { id: "u-hospital", name: "Hospital Municipal", baselineRate: 12.4, dailyScheduled: 140 },
  { id: "u-clinica-mulher", name: "Clínica da Mulher", baselineRate: 19.8, dailyScheduled: 46 },
];

export const UNIT_SUMMARIES: UnitSummary[] = UNITS.map(({ id, name }) => ({
  id,
  name,
}));

// ISO date (YYYY-MM-DD) somente da parte de data, em UTC para ser estável.
export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function daysAgo(n: number, from: Date = new Date()): Date {
  const d = new Date(from);
  d.setUTCDate(d.getUTCDate() - n);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export type DailyUnitSample = {
  date: string;
  unitId: string;
  scheduled: number;
  confirmed: number;
  missed: number;
  recoveredSlots: number;
};

// Gera 91 dias (hoje + 90 anteriores) de amostras por unidade — determinístico
// pela combinação (unidade, data). Adiciona ruído + tendência leve de melhora.
export function buildSamples(): DailyUnitSample[] {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const out: DailyUnitSample[] = [];

  for (const u of UNITS) {
    for (let offset = 90; offset >= 0; offset--) {
      const day = daysAgo(offset, today);
      const dateStr = isoDate(day);
      const rng = makeRng(hashSeed(u.id, dateStr));

      // Tendência: rate cai ~3pp ao longo de 90 dias (efeito Absens).
      const trend = (offset / 90) * 3;
      // Ruído diário ±3pp.
      const noise = (rng() - 0.5) * 6;
      // Fim de semana tem rate menor (menos consultas, mas as marcadas têm comparecimento maior).
      const dow = day.getUTCDay();
      const weekend = dow === 0 || dow === 6 ? -2 : 0;
      const rate = Math.max(2, Math.min(55, u.baselineRate + trend + noise + weekend));

      const scheduled =
        dow === 0 || dow === 6
          ? Math.round(u.dailyScheduled * 0.2)
          : Math.round(u.dailyScheduled * (0.85 + rng() * 0.3));

      const missed = Math.round((scheduled * rate) / 100);
      const confirmed = scheduled - missed;
      // Slots recuperados: ~35-55% das faltas viram nova vaga preenchida.
      const recoveryRate = 0.35 + rng() * 0.2;
      const recoveredSlots = Math.round(missed * recoveryRate);

      out.push({
        date: dateStr,
        unitId: u.id,
        scheduled,
        confirmed,
        missed,
        recoveredSlots,
      });
    }
  }

  return out;
}

const ACTIVITY_KINDS: ActivityKind[] = [
  "confirmation",
  "confirmation",
  "confirmation",
  "cancellation",
  "recovered_slot",
];

// Cria eventos dos últimos 30 minutos (CA05). Determinístico por dia.
export function buildActivityFeed(unitFilterId: string | null): ActivityEvent[] {
  const now = new Date();
  const seedKey = `${now.toISOString().slice(0, 16)}|${unitFilterId ?? "all"}`;
  const rng = makeRng(hashSeed("activity", seedKey));
  const pool = unitFilterId ? UNITS.filter((u) => u.id === unitFilterId) : UNITS;
  const events: ActivityEvent[] = [];
  const eventCount = 14;

  for (let i = 0; i < eventCount; i++) {
    const kind = ACTIVITY_KINDS[Math.floor(rng() * ACTIVITY_KINDS.length)];
    const unit = pool[Math.floor(rng() * pool.length)];
    // Distribui nos últimos 30 minutos.
    const minutesAgo = Math.floor(rng() * 30);
    const secondsAgo = Math.floor(rng() * 60);
    const occurredAt = new Date(now.getTime() - minutesAgo * 60_000 - secondsAgo * 1000);
    const initial = String.fromCharCode(65 + Math.floor(rng() * 26));
    events.push({
      id: `evt-${i}-${seedKey}`,
      kind,
      unitId: unit.id,
      unitName: unit.name,
      occurredAt: occurredAt.toISOString(),
      patientLabel: `Paciente *** ${initial}.`,
    });
  }

  events.sort(
    (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
  );
  return events;
}
