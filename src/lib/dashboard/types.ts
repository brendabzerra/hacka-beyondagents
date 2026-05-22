export type PeriodDays = 7 | 30 | 90;

export type Role = "secretary" | "coordinator";

export type ActivityKind = "confirmation" | "cancellation" | "recovered_slot";

export type UnitSummary = {
  id: string;
  name: string;
};

export type Municipality = {
  id: string;
  name: string;
  uf: string;
  averageAppointmentCostBRL: number;
};

export type KpiDelta = {
  // Variação percentual em pontos absolutos da métrica (ex.: rate cai de 22 para 18 → delta -4).
  // Quando a métrica é em %, a unidade é "pp" (pontos percentuais).
  // Quando é número/valor, a unidade é "%".
  value: number;
  unit: "pp" | "percent";
  // Direction reflete se o número subiu/desceu. A interpretação semântica (melhor/pior)
  // depende da métrica e fica no componente.
  direction: "up" | "down" | "flat";
};

export type KpiCard = {
  key:
    | "absenteeism_rate"
    | "confirmations"
    | "recovered_slots"
    | "estimated_savings";
  label: string;
  // Valor já formatado para exibição (string) e o valor cru para acessibilidade/CSV.
  displayValue: string;
  rawValue: number;
  // Sub-rótulo opcional (ex.: "32% do total agendado").
  subValue?: string;
  delta: KpiDelta;
  // higherIsWorse=true → subida = vermelho (piora); higherIsWorse=false → subida = verde.
  higherIsWorse: boolean;
};

export type TimeseriesPoint = {
  date: string; // YYYY-MM-DD
  rate: number; // 0..100
};

export type UnitRankingRow = {
  unitId: string;
  unitName: string;
  absenteeismRate: number; // 0..100
  scheduled: number;
  missed: number;
};

export type ActivityEvent = {
  id: string;
  kind: ActivityKind;
  unitId: string;
  unitName: string;
  occurredAt: string; // ISO
  patientLabel: string; // ex.: "Paciente *** S."
};

export type DashboardData = {
  municipality: Municipality;
  role: Role;
  // Para coordenadores, a unidade fica fixa e o seletor de unidades fica oculto.
  lockedUnitId: string | null;
  units: UnitSummary[];
  period: PeriodDays;
  appliedUnitId: string | null;
  kpis: KpiCard[];
  timeseries: TimeseriesPoint[];
  ranking: UnitRankingRow[] | null; // null quando filtro por unidade está ativo (CA06)
  activity: ActivityEvent[];
  empty: boolean; // CA09 — município sem dados
  lastUpdatedAt: string; // ISO
};
