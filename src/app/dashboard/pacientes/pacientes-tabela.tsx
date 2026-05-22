"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { anonimizarNome } from "@/lib/pacientes/anonimizar";
import {
  WHATSAPP_STATUS_LABEL,
  type ListFilters,
  type PacienteResumo,
  type WhatsappStatus,
} from "@/lib/pacientes/types";
import {
  exportarCsvPacientes,
  revelarNomePaciente,
} from "./actions";

function statusBadgeClasses(status: WhatsappStatus): string {
  switch (status) {
    case "ativo":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "invalido":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "falha":
      return "bg-red-50 text-red-800 border-red-200";
    case "sem_numero":
      return "bg-slate-100 text-slate-700 border-slate-300";
  }
}

type RevealState = {
  open: boolean;
  pacienteId: string | null;
  nome: string | null;
  isPending: boolean;
  erro: string | null;
};

type ExportState =
  | { stage: "idle" }
  | { stage: "loading" }
  | { stage: "done"; senha: string; nomeArquivo: string }
  | { stage: "error"; mensagem: string };

export function PacientesTabela({
  rows,
  total,
  filtros,
}: {
  rows: PacienteResumo[];
  total: number;
  filtros: ListFilters;
}) {
  const [reveal, setReveal] = useState<RevealState>({
    open: false,
    pacienteId: null,
    nome: null,
    isPending: false,
    erro: null,
  });
  const [revealedIds, setRevealedIds] = useState<Record<string, string>>({});
  const [exportState, setExportState] = useState<ExportState>({ stage: "idle" });
  const [, startTransition] = useTransition();

  const linhas = useMemo(
    () =>
      rows.map((r) => ({
        ...r,
        exibicaoNome: revealedIds[r.id] ?? anonimizarNome(r.nomeCompleto),
        revelado: !!revealedIds[r.id],
      })),
    [rows, revealedIds],
  );

  const pedirRevelacao = (pacienteId: string) => {
    setReveal({
      open: true,
      pacienteId,
      nome: null,
      isPending: false,
      erro: null,
    });
  };

  const confirmarRevelacao = () => {
    if (!reveal.pacienteId) return;
    const pacienteId = reveal.pacienteId;
    setReveal((s) => ({ ...s, isPending: true, erro: null }));
    startTransition(async () => {
      const resp = await revelarNomePaciente(pacienteId);
      if (resp.ok) {
        setRevealedIds((m) => ({ ...m, [pacienteId]: resp.nome }));
        setReveal({
          open: false,
          pacienteId: null,
          nome: null,
          isPending: false,
          erro: null,
        });
      } else {
        setReveal((s) => ({
          ...s,
          isPending: false,
          erro: resp.erro,
        }));
      }
    });
  };

  const cancelarRevelacao = () =>
    setReveal({
      open: false,
      pacienteId: null,
      nome: null,
      isPending: false,
      erro: null,
    });

  const exportar = () => {
    setExportState({ stage: "loading" });
    startTransition(async () => {
      const resp = await exportarCsvPacientes(filtros);
      if (!resp.ok) {
        setExportState({ stage: "error", mensagem: resp.erro });
        return;
      }
      // Download client-side.
      const blob = new Blob([resp.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = resp.nomeArquivo;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportState({
        stage: "done",
        senha: resp.senha,
        nomeArquivo: resp.nomeArquivo,
      });
    });
  };

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <p className="text-sm text-slate-700">
          <strong>{total}</strong> paciente(s) listado(s)
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportar}
            disabled={exportState.stage === "loading" || rows.length === 0}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            {exportState.stage === "loading"
              ? "Gerando CSV…"
              : "Exportar CSV"}
          </button>
        </div>
      </div>

      {exportState.stage === "done" ? (
        <div
          role="status"
          className="border-b border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <p className="font-medium">
            Arquivo gerado: {exportState.nomeArquivo}
          </p>
          <p className="mt-1">
            Senha de proteção exibida{" "}
            <strong>uma única vez</strong> (LGPD):{" "}
            <code className="rounded bg-white px-2 py-0.5 font-mono text-sm tracking-widest text-emerald-900">
              {exportState.senha}
            </code>
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            Caso precise novo download, será gerado outro arquivo com nova senha (CA08).
          </p>
        </div>
      ) : null}

      {exportState.stage === "error" ? (
        <p
          role="alert"
          className="border-b border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {exportState.mensagem}
        </p>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Paciente</th>
              <th className="px-4 py-3 font-medium">Unidade</th>
              <th className="px-4 py-3 font-medium text-right">Consultas (6m)</th>
              <th className="px-4 py-3 font-medium text-right">Faltas (6m)</th>
              <th className="px-4 py-3 font-medium text-right">Absenteísmo</th>
              <th className="px-4 py-3 font-medium">Status WhatsApp</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {linhas.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Nenhum paciente corresponde aos filtros aplicados.
                </td>
              </tr>
            ) : (
              linhas.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          row.revelado
                            ? "font-medium text-slate-900"
                            : "font-mono text-slate-700"
                        }
                      >
                        {row.exibicaoNome}
                      </span>
                      {row.absenteismoRecorrente ? (
                        <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-red-700">
                          Absenteísmo recorrente
                        </span>
                      ) : null}
                      {!row.revelado ? (
                        <button
                          type="button"
                          onClick={() => pedirRevelacao(row.id)}
                          className="text-xs font-medium text-sky-700 underline-offset-2 hover:underline"
                        >
                          Revelar nome
                        </button>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{row.unidadeNome}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {row.totalConsultas6m}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {row.totalFaltas6m}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {row.taxaAbsenteismo.toFixed(1)}%
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClasses(
                        row.whatsappStatus,
                      )}`}
                    >
                      {WHATSAPP_STATUS_LABEL[row.whatsappStatus]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/dashboard/pacientes/${row.id}`}
                      className="text-sm font-medium text-sky-700 hover:underline"
                    >
                      Ver detalhe →
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {reveal.open ? (
        <RevelarModal
          isPending={reveal.isPending}
          erro={reveal.erro}
          onConfirm={confirmarRevelacao}
          onCancel={cancelarRevelacao}
        />
      ) : null}
    </div>
  );
}

function RevelarModal({
  isPending,
  erro,
  onConfirm,
  onCancel,
}: {
  isPending: boolean;
  erro: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="revelar-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
    >
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 id="revelar-titulo" className="text-lg font-semibold text-slate-900">
          Confirmar visualização de dados pessoais
        </h2>
        <p className="mt-2 text-sm text-slate-700">
          Você está prestes a visualizar dados pessoais de um paciente. Esta
          ação será registrada em log de auditoria com seu e-mail, IP,
          horário e identificador do paciente — conforme LGPD.
        </p>
        {erro ? (
          <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {erro}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
          >
            {isPending ? "Registrando…" : "Confirmar e revelar"}
          </button>
        </div>
      </div>
    </div>
  );
}
