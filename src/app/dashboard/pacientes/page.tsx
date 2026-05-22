import { redirect } from "next/navigation";
import Link from "next/link";
import { listPacientes, listUnidades, loadSessaoGestor } from "@/lib/pacientes/data";
import type { ListFilters, WhatsappStatus } from "@/lib/pacientes/types";
import { registrarVisualizacaoLista } from "./actions";
import { PacientesTabela } from "./pacientes-tabela";
import { FiltrosPacientes } from "./filtros-pacientes";

type SearchParams = {
  unidade?: string;
  whatsapp?: string;
  taxa?: string;
  q?: string;
};

const WHATSAPP_VALUES: WhatsappStatus[] = [
  "ativo",
  "invalido",
  "falha",
  "sem_numero",
];

function parseFilters(sp: SearchParams): ListFilters {
  const taxa = sp.taxa ? Number(sp.taxa) : null;
  const wa = sp.whatsapp && (WHATSAPP_VALUES as string[]).includes(sp.whatsapp)
    ? (sp.whatsapp as WhatsappStatus)
    : null;
  return {
    unidadeId: sp.unidade && sp.unidade !== "all" ? sp.unidade : null,
    whatsappStatus: wa,
    taxaMinima: taxa !== null && !Number.isNaN(taxa) ? taxa : null,
    busca: sp.q?.trim() || null,
  };
}

export default async function PacientesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const sessao = await loadSessaoGestor();
  if (!sessao) redirect("/login");

  const filtros = parseFilters(sp);

  const [{ rows, total, cpfBuscaNaoEncontrado }, unidades] = await Promise.all([
    listPacientes(sessao, filtros),
    listUnidades(),
  ]);

  await registrarVisualizacaoLista(filtros);

  return (
    <main className="flex flex-1 flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-700">
              Absens · {sessao.municipioNome}
            </p>
            <h1 className="text-lg font-semibold text-slate-900">
              Gestão de pacientes
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {sessao.papel === "secretario"
                ? "Visão consolidada do município"
                : "Pacientes da sua unidade"}
              {" · "}
              <Link
                href="/dashboard"
                className="text-sky-700 hover:underline"
              >
                voltar ao painel
              </Link>
            </p>
          </div>
          <p
            role="note"
            className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            Nomes anonimizados por padrão (LGPD). Toda revelação é
            registrada em log de auditoria.
          </p>
        </div>
      </header>

      <section className="mx-auto w-full max-w-6xl flex-1 px-6 py-6">
        <FiltrosPacientes
          unidades={unidades}
          filtrosIniciais={filtros}
        />

        {cpfBuscaNaoEncontrado ? (
          <p
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            Paciente não encontrado neste município.
          </p>
        ) : null}

        <PacientesTabela
          rows={rows}
          total={total}
          filtros={filtros}
        />
      </section>
    </main>
  );
}
