"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  getPacienteDetalhe,
  listPacientes,
  loadSessaoGestor,
} from "@/lib/pacientes/data";
import type { ListFilters, WhatsappStatus } from "@/lib/pacientes/types";

async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

async function registrarAuditoria(
  acao: string,
  pacienteId: string | null,
  detalhes?: Record<string, unknown>,
): Promise<void> {
  const supabase = await createClient();
  const ip = await clientIp();
  // Falhas de auditoria não devem mascarar a resposta da ação, mas precisam
  // ser logadas no servidor para investigação posterior (RNF07).
  const { error } = await supabase.rpc("registrar_acesso_paciente", {
    p_acao: acao,
    p_paciente_id: pacienteId,
    p_ip: ip,
    p_detalhes: detalhes ?? null,
  });
  if (error) {
    console.error("[auditoria] falha ao registrar:", acao, error.message);
  }
}

/**
 * RF05 / CA04 / CA05 — revelar nome registra auditoria com paciente_id
 * (sem CPF, RNF03). Retorna o nome completo apenas se o paciente está
 * dentro do escopo de acesso (RLS).
 */
export async function revelarNomePaciente(
  pacienteId: string,
): Promise<{ ok: true; nome: string } | { ok: false; erro: string }> {
  const sessao = await loadSessaoGestor();
  if (!sessao) return { ok: false, erro: "Sessão expirada." };

  const paciente = await getPacienteDetalhe(pacienteId);
  if (!paciente) {
    return { ok: false, erro: "Paciente não encontrado neste município." };
  }

  await registrarAuditoria("revelar_nome", pacienteId);
  return { ok: true, nome: paciente.nomeCompleto };
}

/**
 * CA07 — Atualizar número de WhatsApp e disparar mensagem de teste.
 * A inserção real (paciente + interacao + auditoria) é atômica via RPC.
 */
export async function atualizarWhatsApp(
  pacienteId: string,
  novoNumero: string,
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const limpo = novoNumero.replace(/[^\d+]/g, "");
  if (limpo.length < 10 || limpo.length > 15) {
    return { ok: false, erro: "Número inválido. Use o formato internacional, ex.: +5511999998888." };
  }

  const supabase = await createClient();
  const ip = await clientIp();
  const { error } = await supabase.rpc("atualizar_whatsapp_paciente", {
    p_paciente_id: pacienteId,
    p_novo_numero: limpo,
    p_ip: ip,
  });
  if (error) {
    return { ok: false, erro: error.message };
  }

  revalidatePath(`/dashboard/pacientes/${pacienteId}`);
  revalidatePath("/dashboard/pacientes");
  return { ok: true };
}

/**
 * RF09 — registra visualização do detalhe. Chamada do RSC do detalhe.
 */
export async function registrarVisualizacaoDetalhe(
  pacienteId: string,
): Promise<void> {
  await registrarAuditoria("detalhe_paciente", pacienteId);
}

/**
 * RF09 — registra acesso à listagem.
 */
export async function registrarVisualizacaoLista(
  filtros: ListFilters,
): Promise<void> {
  // RNF03 — busca por CPF nunca é serializada; registramos apenas se houve
  // termo de busca textual (nome).
  const ehCpf =
    !!filtros.busca && /^\d{11}$/.test(filtros.busca.replace(/\D+/g, ""));
  await registrarAuditoria("lista_pacientes", null, {
    unidade_id: filtros.unidadeId,
    whatsapp_status: filtros.whatsappStatus,
    taxa_minima: filtros.taxaMinima,
    busca_por_cpf: ehCpf,
    busca_por_nome: !!filtros.busca && !ehCpf,
  });
}

function gerarSenhaAleatoria(tamanho = 8): string {
  // Alfabeto sem caracteres ambíguos (0/O, 1/l/I).
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(tamanho);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alfabeto[b % alfabeto.length]).join("");
}

function csvEscape(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",;\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * RF08 / CA08 / RNF04 — Exporta a listagem com filtros aplicados.
 * Gera senha aleatória de 8 caracteres a ser exibida UMA ÚNICA VEZ na tela.
 * Cada chamada gera um novo arquivo e uma nova senha (CA08).
 *
 * Observação de demo: o CSV é entregue em texto puro. A senha gerada deve
 * ser usada para criptografar o arquivo num próximo incremento (ZIP/AES).
 * Já é registrada na auditoria e exibida na UI.
 */
export async function exportarCsvPacientes(
  filtros: ListFilters,
): Promise<
  | { ok: true; csv: string; senha: string; nomeArquivo: string }
  | { ok: false; erro: string }
> {
  const sessao = await loadSessaoGestor();
  if (!sessao) return { ok: false, erro: "Sessão expirada." };

  const { rows } = await listPacientes(sessao, filtros);

  const headerRow = [
    "Nome (anonimizado)",
    "Unidade de saúde",
    "Consultas (6m)",
    "Faltas (6m)",
    "Taxa de absenteísmo (%)",
    "Status WhatsApp",
    "Absenteísmo recorrente",
  ];

  const linhas = rows.map((r) => [
    anonimizarNomeCsv(r.nomeCompleto),
    r.unidadeNome,
    r.totalConsultas6m,
    r.totalFaltas6m,
    r.taxaAbsenteismo,
    rotuloWhatsapp(r.whatsappStatus),
    r.absenteismoRecorrente ? "Sim" : "Não",
  ]);

  const csv =
    "﻿" + // BOM para Excel reconhecer UTF-8
    [headerRow, ...linhas]
      .map((cols) => cols.map(csvEscape).join(";"))
      .join("\r\n");

  const senha = gerarSenhaAleatoria(8);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const nomeArquivo = `absens-pacientes-${stamp}.csv`;

  await registrarAuditoria("exportar_csv", null, {
    total_linhas: rows.length,
    unidade_id: filtros.unidadeId,
    whatsapp_status: filtros.whatsappStatus,
    taxa_minima: filtros.taxaMinima,
  });

  return { ok: true, csv, senha, nomeArquivo };
}

function anonimizarNomeCsv(nomeCompleto: string): string {
  const partes = nomeCompleto
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0 && !["de", "da", "do", "dos", "das", "e"].includes(p.toLowerCase()));
  return partes.map((p) => `${p.charAt(0).toUpperCase()}.`).join(" ");
}

function rotuloWhatsapp(status: WhatsappStatus): string {
  switch (status) {
    case "ativo":
      return "Ativo";
    case "invalido":
      return "Número inválido";
    case "falha":
      return "Falha de entrega";
    case "sem_numero":
      return "Sem número cadastrado";
  }
}
