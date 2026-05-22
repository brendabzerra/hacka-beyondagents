export type WhatsappStatus =
  | "ativo"
  | "invalido"
  | "falha"
  | "sem_numero";

export type ConsultaStatus =
  | "confirmada"
  | "compareceu"
  | "faltou"
  | "cancelada";

export type DeliveryStatus = "enviado" | "entregue" | "lido" | "falha";

export type PerfilPapel = "secretario" | "coordenador";

export type Unidade = {
  id: string;
  nome: string;
};

export type PacienteResumo = {
  id: string;
  unidadeId: string;
  unidadeNome: string;
  nomeCompleto: string;
  whatsappStatus: WhatsappStatus;
  totalConsultas6m: number;
  totalFaltas6m: number;
  taxaAbsenteismo: number;
  absenteismoRecorrente: boolean;
};

export type PacienteDetalhe = {
  id: string;
  unidadeId: string;
  unidadeNome: string;
  nomeCompleto: string;
  telefoneWhatsapp: string | null;
  whatsappStatus: WhatsappStatus;
};

export type Consulta = {
  id: string;
  dataConsulta: string;
  especialidade: string;
  status: ConsultaStatus;
};

export type InteracaoWhatsApp = {
  id: string;
  mensagem: string;
  enviadoEm: string;
  deliveryStatus: DeliveryStatus;
  erroDescricao: string | null;
  respostaPaciente: string | null;
};

export type ListFilters = {
  unidadeId: string | null;
  whatsappStatus: WhatsappStatus | null;
  taxaMinima: number | null;
  busca: string | null;
};

export type ListResult = {
  rows: PacienteResumo[];
  total: number;
  cpfBuscaNaoEncontrado: boolean;
};

export type SessaoGestor = {
  userId: string;
  email: string;
  papel: PerfilPapel;
  municipioId: string;
  municipioNome: string;
  unidadeId: string | null;
};

export const WHATSAPP_STATUS_LABEL: Record<WhatsappStatus, string> = {
  ativo: "Ativo",
  invalido: "Número inválido",
  falha: "Falha de entrega",
  sem_numero: "Sem número cadastrado",
};

export const CONSULTA_STATUS_LABEL: Record<ConsultaStatus, string> = {
  confirmada: "Confirmada",
  compareceu: "Compareceu",
  faltou: "Faltou",
  cancelada: "Cancelada pelo paciente",
};

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  enviado: "Enviado",
  entregue: "Entregue",
  lido: "Lido",
  falha: "Falha",
};
