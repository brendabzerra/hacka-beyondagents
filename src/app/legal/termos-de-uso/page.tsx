export const metadata = {
  title: "Termos de Uso — Absens",
};

export default function TermosDeUsoPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-slate-900">
        Termos de Uso
      </h1>
      <p className="mt-4 text-slate-700">
        Estes Termos regulam o uso do Absens, plataforma B2G fornecida pela
        Beyond Agents para gestores municipais de saúde monitorarem indicadores
        de absenteísmo em consultas e exames.
      </p>

      <h2 className="mt-8 text-lg font-semibold text-slate-900">
        1. Aceitação
      </h2>
      <p className="mt-2 text-slate-700">
        Ao concluir o cadastro, o gestor declara estar autorizado pela
        prefeitura à qual representa e concorda com estes Termos e com a
        Política de Privacidade vigente.
      </p>

      <h2 className="mt-6 text-lg font-semibold text-slate-900">
        2. Escopo do acesso
      </h2>
      <p className="mt-2 text-slate-700">
        O perfil <strong>Secretário</strong> tem visão completa do município
        contratante; o perfil <strong>Coordenador de Unidade</strong> tem
        visão restrita à unidade de saúde vinculada na contratação.
      </p>

      <h2 className="mt-6 text-lg font-semibold text-slate-900">
        3. Responsabilidades do gestor
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-6 text-slate-700">
        <li>Manter a confidencialidade da senha e do acesso.</li>
        <li>Comunicar imediatamente ao CS da Beyond qualquer suspeita de
          uso indevido.</li>
        <li>Usar os dados estritamente para finalidades de gestão pública
          em saúde, em conformidade com a LGPD.</li>
      </ul>

      <h2 className="mt-6 text-lg font-semibold text-slate-900">
        4. Suspensão e encerramento
      </h2>
      <p className="mt-2 text-slate-700">
        A Beyond Agents pode suspender o acesso individual em caso de violação
        destes Termos. O encerramento da contratação do município implica
        revogação imediata de todos os perfis vinculados.
      </p>

      <p className="mt-10 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        Conteúdo provisório — pendente de revisão pelo time jurídico antes da
        publicação em produção.
      </p>
    </>
  );
}
