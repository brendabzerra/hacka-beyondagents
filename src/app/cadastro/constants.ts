// Versão dos Termos de Uso vigente — registrada no aceite de cada gestor (CA08).
// Quando os termos forem revisados, incrementar a versão e registrar nova aceitação.
export const TERMS_VERSION = "2026.05.22";

export const TERMS_URL = "/legal/termos-de-uso";
export const PRIVACY_URL = "/legal/politica-de-privacidade";

// RF05 — critérios de força da senha
export const PASSWORD_RULES = {
  minLength: 8,
  requireUppercase: true,
  requireNumber: true,
  requireSpecial: true,
} as const;

export const SPECIAL_CHAR_REGEX = /[!@#$%^&*()_\-+={}\[\]|\\:;"'<>,.?/~`]/;
