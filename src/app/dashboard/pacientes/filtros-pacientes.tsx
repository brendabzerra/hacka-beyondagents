"use client";

import { useId, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { ListFilters, Unidade, WhatsappStatus } from "@/lib/pacientes/types";
import { WHATSAPP_STATUS_LABEL } from "@/lib/pacientes/types";

const WHATSAPP_OPTIONS: WhatsappStatus[] = [
  "ativo",
  "invalido",
  "falha",
  "sem_numero",
];

const TAXA_OPTIONS = [
  { value: "0", label: "Todas" },
  { value: "30", label: "≥ 30%" },
  { value: "50", label: "≥ 50%" },
  { value: "70", label: "≥ 70%" },
];

export function FiltrosPacientes({
  unidades,
  filtrosIniciais,
}: {
  unidades: Unidade[];
  filtrosIniciais: ListFilters;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [busca, setBusca] = useState(filtrosIniciais.busca ?? "");
  const [, startTransition] = useTransition();

  const idBusca = useId();
  const idUnidade = useId();
  const idWhatsapp = useId();
  const idTaxa = useId();

  const aplicar = (overrides: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(overrides)) {
      if (v === null || v === "" || v === "all" || v === "0") next.delete(k);
      else next.set(k, v);
    }
    startTransition(() => {
      router.replace(`/dashboard/pacientes?${next.toString()}`);
    });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    aplicar({ q: busca.trim() || null });
  };

  const limpar = () => {
    setBusca("");
    startTransition(() => router.replace("/dashboard/pacientes"));
  };

  return (
    <form onSubmit={onSubmit} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <label
            htmlFor={idBusca}
            className="block text-xs font-medium text-slate-700"
          >
            Busca por nome ou CPF
          </label>
          <input
            id={idBusca}
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Digite CPF (com ou sem pontuação) ou nome completo"
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30"
          />
        </div>

        <div>
          <label htmlFor={idUnidade} className="block text-xs font-medium text-slate-700">
            Unidade de saúde
          </label>
          <select
            id={idUnidade}
            value={filtrosIniciais.unidadeId ?? "all"}
            onChange={(e) => aplicar({ unidade: e.target.value })}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30"
          >
            <option value="all">Todas</option>
            {unidades.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={idWhatsapp} className="block text-xs font-medium text-slate-700">
            Status do WhatsApp
          </label>
          <select
            id={idWhatsapp}
            value={filtrosIniciais.whatsappStatus ?? "all"}
            onChange={(e) => aplicar({ whatsapp: e.target.value })}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30"
          >
            <option value="all">Todos</option>
            {WHATSAPP_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {WHATSAPP_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={idTaxa} className="block text-xs font-medium text-slate-700">
            Taxa de absenteísmo
          </label>
          <select
            id={idTaxa}
            value={
              filtrosIniciais.taxaMinima !== null
                ? String(filtrosIniciais.taxaMinima)
                : "0"
            }
            onChange={(e) => aplicar({ taxa: e.target.value })}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30"
          >
            {TAXA_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="submit"
          className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
        >
          Buscar
        </button>
        <button
          type="button"
          onClick={limpar}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
        >
          Limpar filtros
        </button>
        <p className="ml-auto text-xs text-slate-500">
          Busca por CPF aceita formato com ou sem pontuação. RNF03: CPF
          processado em memória, jamais persistido em log.
        </p>
      </div>
    </form>
  );
}
