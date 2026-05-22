import type { User } from "@supabase/supabase-js";
import type { Role } from "./types";

// Resolução de papel/escopo. Hoje vem de user_metadata; quando CAD-01 (perfis)
// estiver pronto, troca-se aqui pela consulta à tabela de perfis sem mudar nenhum
// consumidor a jusante.
export function resolveRoleAndUnit(user: User): {
  role: Role;
  lockedUnitId: string | null;
} {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const appMeta = (user.app_metadata ?? {}) as Record<string, unknown>;
  const rawRole =
    (typeof meta.role === "string" && meta.role) ||
    (typeof appMeta.role === "string" && appMeta.role) ||
    "secretary";
  const role: Role = rawRole === "coordinator" ? "coordinator" : "secretary";
  const unit =
    (typeof meta.unit_id === "string" && meta.unit_id) ||
    (typeof appMeta.unit_id === "string" && appMeta.unit_id) ||
    null;
  const lockedUnitId = role === "coordinator" ? unit : null;
  return { role, lockedUnitId };
}

export function parsePeriod(value: string | null | undefined): 7 | 30 | 90 {
  if (value === "7" || value === "30" || value === "90") {
    return Number(value) as 7 | 30 | 90;
  }
  return 30;
}
