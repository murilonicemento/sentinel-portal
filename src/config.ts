import { z } from "zod";

declare global {
  interface Window {
    /** Gerado por docker/entrypoint.sh na subida do container; vence o que veio no build. */
    __SENTINEL_CONFIG__?: Record<string, string | undefined>;
  }
}

const schema = z.object({
  VITE_OIDC_AUTHORITY: z.string().url(),
  VITE_OIDC_CLIENT_ID: z.string().min(1),
  VITE_API_BASE: z
    .string()
    .startsWith("/")
    .transform((v) => v.replace(/\/+$/, "")),
  VITE_GRAFANA_URL: z
    .string()
    .url()
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export type AppConfig = z.infer<typeof schema>;

function compact(values: Record<string, unknown> | undefined) {
  return Object.fromEntries(Object.entries(values ?? {}).filter(([, v]) => v !== undefined && v !== ""));
}

const runtime = typeof window !== "undefined" ? window.__SENTINEL_CONFIG__ : undefined;

/** A aplicação não abre se faltar uma variável (main.tsx mostra o erro). */
export const config: AppConfig = schema.parse({ ...import.meta.env, ...compact(runtime) });
