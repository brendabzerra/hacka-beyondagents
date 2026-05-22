import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  getPacienteDetalhe,
  listConsultas,
  listInteracoesWhatsApp,
  loadSessaoGestor,
} from "@/lib/pacientes/data";
import { registrarVisualizacaoDetalhe } from "../actions";
import { DetalhePaciente } from "./detalhe-paciente";

export default async function PacienteDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sessao = await loadSessaoGestor();
  if (!sessao) redirect("/login");

  const paciente = await getPacienteDetalhe(id);
  if (!paciente) notFound();

  const [consultas, interacoes] = await Promise.all([
    listConsultas(id),
    listInteracoesWhatsApp(id),
  ]);

  await registrarVisualizacaoDetalhe(id);

  return (
    <main className="flex flex-1 flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-700">
              Absens · {sessao.municipioNome}
            </p>
            <h1 className="text-lg font-semibold text-slate-900">
              Detalhe do paciente
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              <Link
                href="/dashboard/pacientes"
                className="text-sky-700 hover:underline"
              >
                ← voltar à listagem
              </Link>
            </p>
          </div>
        </div>
      </header>

      <section className="mx-auto w-full max-w-5xl flex-1 px-6 py-6">
        <DetalhePaciente
          paciente={paciente}
          consultas={consultas}
          interacoes={interacoes}
        />
      </section>
    </main>
  );
}
