export const metadata = {
  title: "Política de Privacidade — Absens",
};

export default function PoliticaDePrivacidadePage() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-slate-900">
        Política de Privacidade (LGPD)
      </h1>
      <p className="mt-4 text-slate-700">
        Esta Política descreve quais dados pessoais o Absens coleta dos
        gestores municipais e como esses dados são tratados, em conformidade
        com a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018).
      </p>

      <h2 className="mt-8 text-lg font-semibold text-slate-900">
        1. Dados coletados
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-6 text-slate-700">
        <li>Nome completo, e-mail institucional e cargo.</li>
        <li>Município (e, para coordenadores, unidade de saúde) de
          responsabilidade.</li>
        <li>Telefone de contato (opcional).</li>
        <li>Senha armazenada em hash bcrypt (mínimo salt rounds 12).</li>
        <li>Metadados do aceite: data, hora, versão dos termos, endereço IP
          e user agent.</li>
      </ul>

      <h2 className="mt-6 text-lg font-semibold text-slate-900">
        2. Finalidades do tratamento
      </h2>
      <p className="mt-2 text-slate-700">
        Os dados são tratados para autenticar o gestor, autorizar acessos
        conforme o perfil contratado pelo município, manter trilha de
        auditoria de acessos a dados de pacientes e atender requisições de
        órgãos de controle.
      </p>

      <h2 className="mt-6 text-lg font-semibold text-slate-900">
        3. Compartilhamento
      </h2>
      <p className="mt-2 text-slate-700">
        Os dados do gestor não são compartilhados com terceiros, exceto com
        a prefeitura contratante e com autoridades públicas mediante ordem
        legal. Sub-processadores de infraestrutura (banco de dados, e-mail
        transacional) são listados no contrato firmado com o município.
      </p>

      <h2 className="mt-6 text-lg font-semibold text-slate-900">
        4. Direitos do titular
      </h2>
      <p className="mt-2 text-slate-700">
        O gestor pode, a qualquer momento, solicitar acesso, correção,
        portabilidade ou exclusão dos seus dados pessoais, contatando o
        encarregado de dados (DPO) da Beyond Agents.
      </p>

      <h2 className="mt-6 text-lg font-semibold text-slate-900">
        5. Retenção
      </h2>
      <p className="mt-2 text-slate-700">
        Os dados do gestor são retidos enquanto o vínculo com a prefeitura
        estiver ativo. O registro de aceite dos Termos é mantido por 5 anos
        após o encerramento do vínculo, em conformidade com o art. 16 da
        LGPD.
      </p>

      <p className="mt-10 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        Conteúdo provisório — pendente de revisão pelo time jurídico antes da
        publicação em produção.
      </p>
    </>
  );
}
