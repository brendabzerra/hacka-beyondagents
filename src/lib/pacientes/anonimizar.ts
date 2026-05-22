/**
 * Anonimização de nomes (RF05 / RNF01). Exibe a inicial de cada parte,
 * separadas por espaço — ex.: "João Silva Souza" → "J. S. S.".
 * Para nomes muito curtos, mantém pelo menos uma inicial.
 */
export function anonimizarNome(nomeCompleto: string): string {
  const partes = nomeCompleto
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0)
    .filter((p) => !["de", "da", "do", "dos", "das", "e"].includes(p.toLowerCase()));

  if (partes.length === 0) return "—";

  return partes
    .map((parte) => `${parte.charAt(0).toUpperCase()}.`)
    .join(" ");
}
