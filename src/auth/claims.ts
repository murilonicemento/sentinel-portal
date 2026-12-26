export const PLATFORM_READ = "Platform.Read";

export interface AccessClaims {
  sub?: string;
  exp?: number;
  roles: string[];
  tenantIds: string[];
}

function base64UrlDecode(segment: string): string {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

const toArray = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" ? [v] : [];

/**
 * Lê o payload do access token. A SPA não valida a assinatura: isso é do backend.
 * Devolve `null` se o token não for um JWT legível.
 */
export function decodeAccessToken(token: string | undefined | null): AccessClaims | null {
  if (!token) return null;
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const json = JSON.parse(base64UrlDecode(payload)) as Record<string, unknown>;
    return {
      sub: typeof json.sub === "string" ? json.sub : undefined,
      exp: typeof json.exp === "number" ? json.exp : undefined,
      roles: toArray(json.role),
      tenantIds: toArray(json.tenant_id),
    };
  } catch {
    return null;
  }
}

export const hasPlatformRead = (claims: AccessClaims | null) => !!claims?.roles.includes(PLATFORM_READ);

/** Papéis de escrita (`*.Write`, `*.Admin`) que o token carrega além do Platform.Read. */
export const writeRoles = (claims: AccessClaims | null) =>
  (claims?.roles ?? []).filter((r) => r.endsWith(".Write") || r.endsWith(".Admin"));
