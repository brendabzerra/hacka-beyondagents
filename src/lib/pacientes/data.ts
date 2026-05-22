import "server-only";
import { createClient } from "@/lib/supabase/server";
import { hashCpf, isCpfShape } from "./cpf";
import type {
  Consulta,
  InteracaoWhatsApp,
  ListFilters,
  ListResult,
  PacienteDetalhe,
  PacienteResumo,
  SessaoGestor,
  Unidade,
  WhatsappStatus,
} from "./types";

/**
 * Garante que o usuário autenticado tenha perfil em public.profiles e
 * devolve o resumo de sessão usado em todas as queries deste módulo.
 */
export async function loadSessaoGestor(): Promise<SessaoGestor | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // Auto-bootstrap (demo). Em produção esse vínculo viria de CAD-01.
  await supabase.rpc("ensure_profile");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, email, papel, municipio_id, unidade_id")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) return null;

  const { data: municipio } = await supabase
    .from("municipios")
    .select("nome")
    .eq("id", profile.municipio_id)
    .maybeSingle();

  return {
    userId: profile.id,
    email: profile.email,
    papel: profile.papel,
    municipioId: profile.municipio_id,
    municipioNome: municipio?.nome ?? "—",
    unidadeId: profile.unidade_id ?? null,
  };
}

export async function listUnidades(): Promise<Unidade[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("unidades_saude")
    .select("id, nome")
    .order("nome");
  return data ?? [];
}

type RawPacienteResumo = {
  id: string;
  unidade_id: string;
  unidade_nome: string;
  nome_completo: string;
  whatsapp_status: WhatsappStatus;
  total_consultas_6m: number;
  total_faltas_6m: number;
  taxa_absenteismo: number;
  absenteismo_recorrente: boolean;
};

function mapResumo(row: RawPacienteResumo): PacienteResumo {
  return {
    id: row.id,
    unidadeId: row.unidade_id,
    unidadeNome: row.unidade_nome,
    nomeCompleto: row.nome_completo,
    whatsappStatus: row.whatsapp_status,
    totalConsultas6m: Number(row.total_consultas_6m),
    totalFaltas6m: Number(row.total_faltas_6m),
    taxaAbsenteismo: Number(row.taxa_absenteismo),
    absenteismoRecorrente: row.absenteismo_recorrente,
  };
}

export async function listPacientes(
  sessao: SessaoGestor,
  filters: ListFilters,
): Promise<ListResult> {
  const supabase = await createClient();
  let cpfBuscaNaoEncontrado = false;

  // CA02 — busca por CPF tem prioridade e retorna 0 ou 1 paciente.
  const buscaCpf = filters.busca && isCpfShape(filters.busca) ? filters.busca : null;

  let query = supabase
    .from("v_pacientes_resumo")
    .select(
      "id, unidade_id, unidade_nome, nome_completo, whatsapp_status, total_consultas_6m, total_faltas_6m, taxa_absenteismo, absenteismo_recorrente",
    )
    .order("nome_completo");

  if (filters.unidadeId) {
    query = query.eq("unidade_id", filters.unidadeId);
  }
  if (filters.whatsappStatus) {
    query = query.eq("whatsapp_status", filters.whatsappStatus);
  }
  if (filters.taxaMinima !== null) {
    query = query.gte("taxa_absenteismo", filters.taxaMinima);
  }

  if (buscaCpf) {
    const hash = await hashCpf(buscaCpf);
    // Combina busca por CPF com filtro de município via tabela pacientes
    const { data: idsByCpf } = await supabase
      .from("pacientes")
      .select("id")
      .eq("cpf_hash", hash)
      .limit(1);
    const ids = (idsByCpf ?? []).map((r) => r.id);
    if (ids.length === 0) {
      cpfBuscaNaoEncontrado = true;
      return { rows: [], total: 0, cpfBuscaNaoEncontrado };
    }
    query = query.in("id", ids);
  } else if (filters.busca && filters.busca.trim().length > 0) {
    const termo = filters.busca.trim();
    query = query.ilike("nome_completo", `%${termo}%`);
  }

  // Limita defensivamente — paginação real fica para iteração futura.
  query = query.limit(200);
  void sessao; // RLS já isola por município/unidade; sessão é usada para auditoria.

  const { data, error } = await query;
  if (error) {
    throw new Error(`Falha ao consultar pacientes: ${error.message}`);
  }

  const rows = (data as RawPacienteResumo[] | null)?.map(mapResumo) ?? [];
  return { rows, total: rows.length, cpfBuscaNaoEncontrado };
}

export async function getPacienteDetalhe(
  pacienteId: string,
): Promise<PacienteDetalhe | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("pacientes")
    .select(
      "id, unidade_id, nome_completo, telefone_whatsapp, whatsapp_status, unidades_saude!inner(nome)",
    )
    .eq("id", pacienteId)
    .maybeSingle();

  if (!data) return null;

  const unidadeNome =
    (data as unknown as { unidades_saude?: { nome?: string } }).unidades_saude
      ?.nome ?? "—";

  return {
    id: data.id,
    unidadeId: data.unidade_id,
    unidadeNome,
    nomeCompleto: data.nome_completo,
    telefoneWhatsapp: data.telefone_whatsapp,
    whatsappStatus: data.whatsapp_status,
  };
}

export async function listConsultas(pacienteId: string): Promise<Consulta[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("consultas")
    .select("id, data_consulta, especialidade, status")
    .eq("paciente_id", pacienteId)
    .order("data_consulta", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []).map((c) => ({
    id: c.id,
    dataConsulta: c.data_consulta,
    especialidade: c.especialidade,
    status: c.status,
  }));
}

export async function listInteracoesWhatsApp(
  pacienteId: string,
): Promise<InteracaoWhatsApp[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("interacoes_whatsapp")
    .select(
      "id, mensagem, enviado_em, delivery_status, erro_descricao, resposta_paciente",
    )
    .eq("paciente_id", pacienteId)
    .order("enviado_em", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []).map((m) => ({
    id: m.id,
    mensagem: m.mensagem,
    enviadoEm: m.enviado_em,
    deliveryStatus: m.delivery_status,
    erroDescricao: m.erro_descricao,
    respostaPaciente: m.resposta_paciente,
  }));
}
