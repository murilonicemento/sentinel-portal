/**
 * Plugin do Vite para o modo `pnpm dev:mock` (só `vite --mode mock`, nunca no build):
 * - um Keycloak falso em /__mock/oidc (discovery, tela de login com escolha de perfil, token,
 *   refresh e logout), para o fluxo OIDC real do oidc-client-ts rodar sem o compose;
 * - /mockServiceWorker.js servido do pacote msw, sem copiar o arquivo para public/ (e para o dist).
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

export const MOCK_REALM_PATH = "/__mock/oidc/realms/sentinel";
const CLIENT_ID = "sentinel-portal";
const ACCESS_TOKEN_SECONDS = 300; // como o realm: 5 minutos, para a renovação silenciosa acontecer

/** Perfis da tela de login falsa. */
const PROFILES = {
  reader: {
    sub: "b1f0c2d4-0000-4000-8000-000000000001",
    username: "sentinel-platform-reader",
    roles: ["Platform.Read"],
    label: "Leitor da plataforma",
    hint: "Só Platform.Read: o perfil recomendado.",
  },
  writer: {
    sub: "b1f0c2d4-0000-4000-8000-000000000002",
    username: "sentinel-dev",
    roles: ["Platform.Read", "Tenants.Write", "Alerts.Write", "Catalog.Admin"],
    label: "Desenvolvedor",
    hint: "Platform.Read e papéis de escrita: o portal mostra um aviso.",
  },
  norole: {
    sub: "b1f0c2d4-0000-4000-8000-000000000003",
    username: "operador-municipal",
    roles: ["Alerts.Read"],
    label: "Operador sem Platform.Read",
    hint: "Cai em “Acesso não autorizado”.",
  },
} as const;
type ProfileId = keyof typeof PROFILES;

const SCENARIOS = [
  ["normal", "Normal"],
  ["slow", "Lento (1,5 a 3 s por resposta)"],
  ["flaky", "Instável (500 e 429 aleatórios)"],
  ["empty", "Vazio (nenhum dado)"],
] as const;

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");
const jwt = (claims: object) =>
  `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "mock" }))}.${b64url(JSON.stringify(claims))}.${b64url("mock-signature")}`;

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function issueTokens(origin: string, profileId: ProfileId, nonce?: string) {
  const p = PROFILES[profileId];
  const now = Math.floor(Date.now() / 1000);
  const iss = `${origin}${MOCK_REALM_PATH}`;
  const common = {
    iss,
    sub: p.sub,
    iat: now,
    exp: now + ACCESS_TOKEN_SECONDS,
    azp: CLIENT_ID,
    auth_time: now,
  };
  return {
    access_token: jwt({ ...common, aud: "sentinel", role: p.roles, tenant_id: [], scope: "openid sentinel" }),
    id_token: jwt({
      ...common,
      aud: CLIENT_ID,
      preferred_username: p.username,
      name: p.label,
      ...(nonce ? { nonce } : {}),
    }),
    refresh_token: `mock-refresh.${profileId}`,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_SECONDS,
    scope: "openid",
  };
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
}

function send(
  res: ServerResponse,
  status: number,
  type: string,
  body: string,
  headers: Record<string, string> = {},
) {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", ...headers });
  res.end(body);
}

/** Só aceita voltar para a própria origem (como o client do Keycloak, que só aceita localhost:5173). */
function sameOrigin(url: string | null, origin: string) {
  try {
    return !!url && new URL(url).origin === origin;
  } catch {
    return false;
  }
}

function loginPage(params: URLSearchParams) {
  const hidden = ["redirect_uri", "state", "nonce"]
    .map((k) =>
      params.get(k) ? `<input type="hidden" name="${k}" value="${escapeHtml(params.get(k)!)}">` : "",
    )
    .join("");
  const profiles = (Object.keys(PROFILES) as ProfileId[])
    .map((id, i) => {
      const p = PROFILES[id];
      return `<label class="opt"><input type="radio" name="profile" value="${id}" ${i === 0 ? "checked" : ""}><span><strong>${escapeHtml(p.label)}</strong> <code>${escapeHtml(p.username)}</code><br><small>${escapeHtml(p.hint)} Papéis: ${escapeHtml(p.roles.join(", "))}</small></span></label>`;
    })
    .join("");
  const scenarios = SCENARIOS.map(([v, l]) => `<option value="${v}">${escapeHtml(l)}</option>`).join("");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Login falso · Sentinel</title>
<style>
body{font-family:system-ui,sans-serif;background:#f7f8fa;color:#191919;display:grid;place-items:center;min-height:100vh;margin:0}
form{background:#fff;border:1px solid #e2e5e9;border-radius:10px;padding:28px;width:min(30rem,92vw);box-shadow:0 1px 3px #0001}
h1{font-size:18px;margin:0 0 4px}p{color:#5c6370;font-size:13px;margin:0 0 18px}
.opt{display:flex;gap:10px;align-items:flex-start;border:1px solid #e2e5e9;border-radius:8px;padding:10px 12px;margin-bottom:8px;cursor:pointer;font-size:14px}
.opt:has(input:checked){border-color:#0f766e;background:#e6f2f1}small{color:#5c6370}code{font-size:12px}
label.f{display:block;font-size:12px;color:#5c6370;margin:16px 0 4px}select{width:100%;height:36px;border:1px solid #d4d8de;border-radius:6px;padding:0 8px}
button{margin-top:18px;width:100%;height:38px;border:0;border-radius:6px;background:#0f766e;color:#fff;font-weight:600;cursor:pointer}
.tag{display:inline-block;background:#fef3c7;color:#78350f;border-radius:99px;padding:2px 8px;font-size:11px;margin-bottom:10px}
@media (prefers-color-scheme:dark){body{background:#0e1113;color:#e6e8eb}form{background:#171b1f;border-color:#2d333a}p,small{color:#9aa3ad}.opt{border-color:#2d333a}.opt:has(input:checked){border-color:#2dd4bf;background:#12302d}select{background:#22272d;color:#e6e8eb;border-color:#3b424a}button{background:#2dd4bf;color:#04201d}}
</style></head><body>
<form method="post" action="${MOCK_REALM_PATH}/protocol/openid-connect/auth">
<span class="tag">Keycloak falso · pnpm dev:mock</span>
<h1>Entrar no portal</h1><p>Escolha o perfil. Nenhuma senha: os tokens são falsos e só valem para a API falsa.</p>
${profiles}
<label class="f" for="scenario">Cenário da API falsa</label><select id="scenario" name="scenario">${scenarios}</select>
${hidden}<button type="submit">Entrar</button></form>
<script>
const s=document.getElementById("scenario");s.value=localStorage.getItem("sentinel-mock:scenario")||"normal";
document.querySelector("form").addEventListener("submit",()=>localStorage.setItem("sentinel-mock:scenario",s.value));
</script></body></html>`;
}

export function sentinelMockPlugin(): Plugin {
  const require = createRequire(import.meta.url);
  const workerPath = require.resolve("msw/mockServiceWorker.js");

  return {
    name: "sentinel-mock",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const origin = `http://${req.headers.host}`;
        const url = new URL(req.url ?? "/", origin);
        const path = url.pathname;

        if (path === "/mockServiceWorker.js") {
          return send(res, 200, "text/javascript", readFileSync(workerPath, "utf8"), {
            "Service-Worker-Allowed": "/",
          });
        }
        if (!path.startsWith(MOCK_REALM_PATH)) return next();
        const sub = path.slice(MOCK_REALM_PATH.length);
        const issuer = `${origin}${MOCK_REALM_PATH}`;

        if (sub === "/.well-known/openid-configuration") {
          return send(
            res,
            200,
            "application/json",
            JSON.stringify({
              issuer,
              authorization_endpoint: `${issuer}/protocol/openid-connect/auth`,
              token_endpoint: `${issuer}/protocol/openid-connect/token`,
              end_session_endpoint: `${issuer}/protocol/openid-connect/logout`,
              userinfo_endpoint: `${issuer}/protocol/openid-connect/userinfo`,
              jwks_uri: `${issuer}/protocol/openid-connect/certs`,
              response_types_supported: ["code"],
              grant_types_supported: ["authorization_code", "refresh_token"],
              code_challenge_methods_supported: ["S256"],
              subject_types_supported: ["public"],
              id_token_signing_alg_values_supported: ["RS256"],
            }),
          );
        }

        if (sub === "/protocol/openid-connect/auth") {
          if (req.method === "GET") {
            if (url.searchParams.get("client_id") !== CLIENT_ID)
              return send(res, 400, "text/plain", "client_id desconhecido");
            if (url.searchParams.get("code_challenge_method") !== "S256")
              return send(res, 400, "text/plain", "PKCE S256 obrigatório");
            if (!sameOrigin(url.searchParams.get("redirect_uri"), origin))
              return send(res, 400, "text/plain", "redirect_uri inválido");
            return send(res, 200, "text/html; charset=utf-8", loginPage(url.searchParams));
          }
          const form = await readBody(req);
          const redirect = form.get("redirect_uri");
          const profile = form.get("profile") as ProfileId;
          if (!sameOrigin(redirect, origin) || !(profile in PROFILES))
            return send(res, 400, "text/plain", "pedido inválido");
          const code = b64url(JSON.stringify({ profile, nonce: form.get("nonce") ?? undefined }));
          const back = new URL(redirect!);
          back.searchParams.set("code", code);
          if (form.get("state")) back.searchParams.set("state", form.get("state")!);
          back.searchParams.set("session_state", "mock");
          return send(res, 302, "text/plain", "", { Location: back.toString() });
        }

        if (sub === "/protocol/openid-connect/token" && req.method === "POST") {
          const form = await readBody(req);
          try {
            if (form.get("grant_type") === "authorization_code") {
              if (!form.get("code_verifier")) throw new Error("code_verifier ausente");
              const { profile, nonce } = JSON.parse(
                Buffer.from(form.get("code") ?? "", "base64url").toString("utf8"),
              ) as { profile: ProfileId; nonce?: string };
              if (!(profile in PROFILES)) throw new Error("code inválido");
              return send(res, 200, "application/json", JSON.stringify(issueTokens(origin, profile, nonce)));
            }
            if (form.get("grant_type") === "refresh_token") {
              const profile = (form.get("refresh_token") ?? "").replace(/^mock-refresh\./, "") as ProfileId;
              if (!(profile in PROFILES)) throw new Error("refresh_token inválido");
              return send(res, 200, "application/json", JSON.stringify(issueTokens(origin, profile)));
            }
            throw new Error("grant_type não suportado");
          } catch (e) {
            return send(
              res,
              400,
              "application/json",
              JSON.stringify({ error: "invalid_grant", error_description: (e as Error).message }),
            );
          }
        }

        if (sub === "/protocol/openid-connect/logout") {
          const back = url.searchParams.get("post_logout_redirect_uri");
          return send(res, 302, "text/plain", "", { Location: sameOrigin(back, origin) ? back! : "/" });
        }

        return send(res, 404, "text/plain", "rota do Keycloak falso desconhecida");
      });
    },
  };
}
