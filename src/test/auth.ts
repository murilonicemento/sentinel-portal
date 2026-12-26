/** Estado de autenticação simulado (react-oidc-context e oidc-client-ts são mockados no setup). */

const b64url = (o: object) =>
  btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

export function fakeJwt(claims: Record<string, unknown>) {
  return `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url({ iss: "http://localhost:8081/realms/sentinel", aud: "sentinel", sub: "1a2b", azp: "sentinel-portal", exp: Math.floor(Date.now() / 1000) + 300, tenant_id: [], ...claims })}.sig`;
}

export interface FakeAuthState {
  isLoading: boolean;
  isAuthenticated: boolean;
  error?: Error;
  activeNavigator?: string;
  user: { access_token: string; expired: boolean; profile: Record<string, unknown>; state?: unknown } | null;
}

export const authState: { current: FakeAuthState } = { current: signedIn() };

export function signedIn(roles: string[] = ["Platform.Read"]): FakeAuthState {
  return {
    isLoading: false,
    isAuthenticated: true,
    user: {
      access_token: fakeJwt({ role: roles }),
      expired: false,
      profile: { sub: "1a2b", preferred_username: "sentinel-platform-reader" },
    },
  };
}
