import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { authState, signedIn } from "./auth";
import { server } from "./server";

vi.mock("@/auth/oidc", () => ({
  userManager: {
    getUser: vi.fn(async () => authState.current.user),
    signinSilent: vi.fn(async () => null),
    signinRedirect: vi.fn(async () => undefined),
  },
  redirectToLogin: vi.fn(async () => undefined),
  safeReturnTo: (s: unknown) => (s as { returnTo?: string })?.returnTo ?? "/",
  currentLocation: () => "/",
}));

vi.mock("react-oidc-context", () => ({
  useAuth: () => ({ ...authState.current, signoutRedirect: vi.fn(), signinRedirect: vi.fn() }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// A primeira renderização de cada tela carrega o módulo da rota (lazy).
configure({ asyncUtilTimeout: 5000 });

// jsdom não tem ResizeObserver (Recharts) nem matchMedia.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
window.HTMLElement.prototype.scrollIntoView ??= () => {};
window.scrollTo = () => {};

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  authState.current = signedIn();
});
afterAll(() => server.close());
