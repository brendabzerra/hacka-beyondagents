export function EmptyState({ municipalityName }: { municipalityName: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-sky-50 text-sky-700">
        <svg
          aria-hidden="true"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </svg>
      </div>
      <h2 className="mt-4 text-base font-semibold text-slate-900">
        {municipalityName} está em configuração
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Os dados de absenteísmo aparecerão aqui assim que a integração com o
        sistema de agendamento for concluída. Isso costuma levar até 48h após o
        onboarding.
      </p>
      <a
        href="mailto:cs@absens.com.br?subject=Suporte%20de%20onboarding"
        className="mt-5 inline-flex items-center gap-2 rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
      >
        Falar com nosso Customer Success
      </a>
    </div>
  );
}
