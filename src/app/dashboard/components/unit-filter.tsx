"use client";

import { useId } from "react";
import type { UnitSummary } from "@/lib/dashboard/types";

export function UnitFilter({
  units,
  value,
  onChange,
  locked,
  disabled,
}: {
  units: UnitSummary[];
  value: string | null;
  onChange: (next: string | null) => void;
  locked: boolean;
  disabled?: boolean;
}) {
  const id = useId();

  // CA10 — Coordenador: unidade fixa, seletor inerte (não renderiza dropdown).
  if (locked) {
    const unit = units[0];
    return (
      <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Unidade
        </span>
        <span className="font-medium text-slate-900">
          {unit?.name ?? "—"}
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2">
      <label
        htmlFor={id}
        className="text-xs font-medium uppercase tracking-wide text-slate-500"
      >
        Unidade
      </label>
      <select
        id={id}
        value={value ?? "all"}
        onChange={(e) => {
          const v = e.target.value;
          onChange(v === "all" ? null : v);
        }}
        disabled={disabled}
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 shadow-sm outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <option value="all">Todas as unidades</option>
        {units.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </select>
    </div>
  );
}
