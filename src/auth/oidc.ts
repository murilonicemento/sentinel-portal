import { UserManager, WebStorageStateStore } from "oidc-client-ts";
import { config } from "../config";

export const userManager = new UserManager({
  authority: config.VITE_OIDC_AUTHORITY,
  client_id: config.VITE_OIDC_CLIENT_ID,
  redirect_uri: `${window.location.origin}/auth/callback`,
  post_logout_redirect_uri: `${window.location.origin}/`,
  response_type: "code", // PKCE é automático
  scope: "openid", // o escopo sentinel é padrão do client
  automaticSilentRenew: true, // renova pelo refresh token antes de expirar
  // Tokens só no sessionStorage (guia, seção 13).
  userStore: new WebStorageStateStore({ store: window.sessionStorage }),
  stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
});

/** Estado guardado no login para voltar à página de origem. */
export interface SigninState {
  returnTo: string;
}

export const currentLocation = () =>
  `${window.location.pathname}${window.location.search}${window.location.hash}`;

let redirecting: Promise<void> | null = null;

/**
 * Leva ao Keycloak e volta para a URL atual depois do login. Uma vez só: o StrictMode roda efeitos
 * em dobro e várias requisições podem receber 401 juntas, e cada chamada gravaria um state novo.
 */
export function redirectToLogin(returnTo: string = currentLocation()) {
  redirecting ??= userManager
    .signinRedirect({ state: { returnTo } satisfies SigninState })
    .catch((error: unknown) => {
      redirecting = null;
      throw error;
    });
  return redirecting;
}

/** Aceita só caminhos da própria origem, para não virar um redirecionamento aberto. */
export function safeReturnTo(state: unknown): string {
  const value = (state as Partial<SigninState> | undefined)?.returnTo;
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/";
  if (value.startsWith("/auth/callback")) return "/";
  return value;
}
