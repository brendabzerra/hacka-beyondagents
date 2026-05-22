"use client";

import { useState, useTransition } from "react";
import { anonimizarNome } from "@/lib/pacientes/anonimizar";
import {
  CONSULTA_STATUS_LABEL,
  DELIVERY_STATUS_LABEL,
  WHATSAPP_STATUS_LABEL,
  type Consulta,
  type DeliveryStatus,
  type InteracaoWhatsApp,
  type PacienteDetalhe,
  type WhatsappStatus,
} from "@/lib/pacientes/types";
import {
  atualizarWhatsApp,
  revelarNomePaciente,
} from "../actions";

function statusBadge(status: WhatsappStatus): string {
  switch (status) {
    case "ativo":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "invalido":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "falha":
      return "border-red-200 bg-red-50 text-red-800";
    case "sem_numero":
      return "border-slate-300 bg-slate-100 text-slate-700";
  }
}

function consultaBadge(status: Consulta["status"]): string {
  switch (status) {
    case "compareceu":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "confirmada":
      return "border-sky-200 bg-sky-50 text-sky-800";
    case "faltou":
      return "border-red-200 bg-red-50 text-red-800";
    case "cancelada":
      return "border-slate-300 bg-slate-100 text-slate-700";
  }
}

function deliveryBadge(status: DeliveryStatus): string {
  switch (status) {
    case "enviado":
      return "border-slate-300 bg-slate-100 text-slate-700";
    case "entregue":
      return "border-sky-200 bg-sky-50 text-sky-800";
    case "lido":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "falha":
      return "border-red-200 bg-red-50 text-red-800";
  }
}

function formatDate(iso: string): string {
  // Aceita YYYY-MM-DD e ISO timestamp.
  const d = iso.length === 10 ? new Date(`${iso}T12:00:00`) : new Date(iso);
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DetalhePaciente({
  paciente,
  consultas,
  interacoes,
}: {
  paciente: PacienteDetalhe;
  consultas: Consulta[];
  interacoes: InteracaoWhatsApp[];
}) {
  const [nomeRevelado, setNomeRevelado] = useState<string | null>(null);
  const [modal, setModal] = useState<{ aberto: boolean; erro: string | null; pendente: boolean }>({
    aberto: false,
    erro: null,
    pendente: false,
  });
  const [, startTransition] = useTransition();

  const exibicaoNome = nomeRevelado ?? anonimizarNome(paciente.nomeCompleto);

  const confirmarRevelacao = () => {
    setModal((m) => ({ ...m, pendente: true, erro: null }));
    startTransition(async () => {
      const r = await revelarNomePaciente(paciente.id);
      if (r.ok) {
        setNomeRevelado(r.nome);
        setModal({ aberto: false, erro: null, pendente: false });
      } else {
        setModal({ aberto: true, erro: r.erro, pendente: false });
      }
    });
  };

  return (
    <div className="space-y-6">
      <DadosBasicos
        paciente={paciente}
        exibicaoNome={exibicaoNome}
        nomeRevelado={!!nomeRevelado}
        onRevelar={() => setModal({ aberto: true, erro: null, pendente: false })}
      />

      <AtualizarWhatsApp
        pacienteId={paciente.id}
        numeroAtual={paciente.telefoneWhatsapp}
      />

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          Histórico de consultas
        </h2>
        <p className="text-xs text-slate-500">
          Últimas {consultas.length} consultas registradas.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Data</th>
                <th className="px-3 py-2 font-medium">Especialidade</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {consultas.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-3 py-6 text-center text-slate-500">
                    Sem consultas registradas.
                  </td>
                </tr>
              ) : (
                consultas.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3 py-2 tabular-nums text-slate-700">
                      {formatDate(c.dataConsulta)}
                    </td>
                    <td className="px-3 py-2 text-slate-800">
                      {c.especialidade}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${consultaBadge(
                          c.status,
                        )}`}
                      >
                        {CONSULTA_STATUS_LABEL[c.status]}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          Interações WhatsApp
        </h2>
        <p className="text-xs text-slate-500">
          Mensagens enviadas pelo Absens, com status de entrega e resposta
          quando houver.
        </p>
        <ul className="mt-3 space-y-3">
          {interacoes.length === 0 ? (
            <li className="rounded-md border border-dashed border-slate-300 px-3 py-6 text-center text-sm text-slate-500">
              Sem interações registradas.
            </li>
          ) : (
            interacoes.map((m) => (
              <li
                key={m.id}
                className="rounded-md border border-slate-200 bg-slate-50/60 px-3 py-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    {formatDateTime(m.enviadoEm)}
                  </span>
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${deliveryBadge(
                      m.deliveryStatus,
                    )}`}
                  >
                    {DELIVERY_STATUS_LABEL[m.deliveryStatus]}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-800">{m.mensagem}</p>
                {m.deliveryStatus === "falha" && m.erroDescricao ? (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    Falha de entrega: {m.erroDescricao}
                  </p>
                ) : null}
                {m.respostaPaciente ? (
                  <p className="mt-1 rounded-md bg-white px-2 py-1 text-sm italic text-slate-700">
                    Paciente: {m.respostaPaciente}
                  </p>
                ) : null}
              </li>
            ))
          )}
        </ul>
      </section>

      {modal.aberto ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">
              Confirmar visualização de dados pessoais
            </h3>
            <p className="mt-2 text-sm text-slate-700">
              Você está prestes a visualizar dados pessoais de um paciente.
              Esta ação será registrada em log de auditoria com seu e-mail,
              IP, horário e identificador do paciente.
            </p>
            {modal.erro ? (
              <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {modal.erro}
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal({ aberto: false, erro: null, pendente: false })}
                disabled={modal.pendente}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarRevelacao}
                disabled={modal.pendente}
                className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
              >
                {modal.pendente ? "Registrando…" : "Confirmar e revelar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DadosBasicos({
  paciente,
  exibicaoNome,
  nomeRevelado,
  onRevelar,
}: {
  paciente: PacienteDetalhe;
  exibicaoNome: string;
  nomeRevelado: boolean;
  onRevelar: () => void;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">
        Dados básicos
      </h2>
      <dl className="mt-3 grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-xs uppercase tracking-wider text-slate-500">
            Nome
          </dt>
          <dd className="mt-1 flex flex-wrap items-center gap-2 text-base font-medium text-slate-900">
            <span className={nomeRevelado ? "" : "font-mono"}>{exibicaoNome}</span>
            {!nomeRevelado ? (
              <button
                type="button"
                onClick={onRevelar}
                className="text-xs font-medium text-sky-700 underline-offset-2 hover:underline"
              >
                Revelar nome
              </button>
            ) : null}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wider text-slate-500">
            Unidade
          </dt>
          <dd className="mt-1 text-base text-slate-900">
            {paciente.unidadeNome}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wider text-slate-500">
            Status WhatsApp
          </dt>
          <dd className="mt-1">
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadge(
                paciente.whatsappStatus,
              )}`}
            >
              {WHATSAPP_STATUS_LABEL[paciente.whatsappStatus]}
            </span>
          </dd>
        </div>
      </dl>
    </section>
  );
}

function AtualizarWhatsApp({
  pacienteId,
  numeroAtual,
}: {
  pacienteId: string;
  numeroAtual: string | null;
}) {
  const [valor, setValor] = useState(numeroAtual ?? "");
  const [estado, setEstado] = useState<
    | { tipo: "idle" }
    | { tipo: "enviando" }
    | { tipo: "ok" }
    | { tipo: "erro"; mensagem: string }
  >({ tipo: "idle" });
  const [, startTransition] = useTransition();

  const submeter = (e: React.FormEvent) => {
    e.preventDefault();
    setEstado({ tipo: "enviando" });
    startTransition(async () => {
      const r = await atualizarWhatsApp(pacienteId, valor);
      if (r.ok) {
        setEstado({ tipo: "ok" });
      } else {
        setEstado({ tipo: "erro", mensagem: r.erro });
      }
    });
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">
        Atualizar número de WhatsApp
      </h2>
      <p className="text-xs text-slate-500">
        Ao salvar, o Absens envia automaticamente mensagem de teste para
        confirmar o canal (CA07).
      </p>
      <form onSubmit={submeter} className="mt-3 flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-[240px]">
          <label className="block text-xs font-medium text-slate-700">
            Novo número (formato internacional)
          </label>
          <input
            type="tel"
            inputMode="tel"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="+5511999998888"
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30"
            required
          />
        </div>
        <button
          type="submit"
          disabled={estado.tipo === "enviando"}
          className="rounded-md bg-sky-700 px-3 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
        >
          {estado.tipo === "enviando" ? "Salvando…" : "Salvar e enviar teste"}
        </button>
      </form>
      {estado.tipo === "ok" ? (
        <p role="status" className="mt-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Número atualizado. Mensagem de teste enviada — a entrega será
          confirmada em até 2 minutos.
        </p>
      ) : null}
      {estado.tipo === "erro" ? (
        <p role="alert" className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {estado.mensagem}
        </p>
      ) : null}
    </section>
  );
}
