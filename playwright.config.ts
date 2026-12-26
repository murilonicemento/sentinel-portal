import { defineConfig, devices } from "@playwright/test";

/**
 * Ponta a ponta contra o compose do repositório sentinel (guia, seção 5.1) e o `pnpm dev`.
 * Variáveis: E2E_PASSWORD (senha do sentinel-platform-reader, a KEYCLOAK_DEV_USER_PASSWORD do platform/.env);
 * opcionalmente E2E_NO_ROLE_USER e E2E_NO_ROLE_PASSWORD para um usuário sem Platform.Read.
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1, // o gateway limita 300 req/min por IP
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:5173",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
