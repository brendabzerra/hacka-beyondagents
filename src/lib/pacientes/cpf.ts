/**
 * Utilitários de CPF. CPF é PII sensível (LGPD): trate apenas em memória,
 * jamais logue, persista em texto ou exponha em URLs.
 */

export function digitsOnly(value: string): string {
  return value.replace(/\D+/g, "");
}

export function isCpfShape(value: string): boolean {
  return /^\d{11}$/.test(digitsOnly(value));
}

/**
 * SHA-256 dos 11 dígitos do CPF, em hex minúsculo. Match com pacientes.cpf_hash.
 * Usa Web Crypto (disponível em Node 20+ via `crypto.webcrypto` ou globalmente
 * no runtime Edge).
 */
export async function hashCpf(value: string): Promise<string> {
  const digits = digitsOnly(value);
  if (digits.length !== 11) {
    throw new Error("CPF deve conter 11 dígitos.");
  }
  const data = new TextEncoder().encode(digits);
  const buffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
