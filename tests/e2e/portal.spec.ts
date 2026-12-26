import { expect, test, type Page } from "@playwright/test";

const USER = process.env.E2E_USER ?? "sentinel-platform-reader";
const PASSWORD = process.env.E2E_PASSWORD;

async function login(page: Page, username: string, password: string, path = "/") {
  await page.goto(path);
  // Formulário de login do Keycloak (realm sentinel).
  await page.locator("#username").fill(username);
  await page.locator("#password").fill(password);
  await page.locator("#kc-login").click();
}

test.describe("portal com Platform.Read", () => {
  test.skip(!PASSWORD, "defina E2E_PASSWORD para rodar contra o compose");

  test.beforeEach(async ({ page }) => {
    await login(page, USER, PASSWORD!);
    await expect(page.getByTestId("username")).toHaveText(USER);
  });

  test("volta para a página de origem depois do login", async ({ browser }) => {
    const page = await browser.newPage();
    await login(page, USER, PASSWORD!, "/alerts?status=Open");
    await expect(page).toHaveURL(/\/alerts\?status=Open/);
    await expect(page.getByRole("heading", { name: "Alertas" })).toBeVisible();
    await page.close();
  });

  const screens: [string, string][] = [
    ["Visão geral", "Visão geral"],
    ["Tenants", "Tenants"],
    ["Planos", "Planos"],
    ["Eventos detectados", "Eventos detectados"],
    ["Alertas", "Alertas"],
    ["Notificações", "Notificações"],
    ["Mapa", "Mapa"],
    ["Catálogo de risco", "Catálogo de risco"],
    ["Avaliações de risco", "Avaliações de risco"],
    ["Auditoria", "Auditoria"],
  ];

  test("navega por todas as telas sem erro de servidor nem de permissão", async ({ page }) => {
    const failures: string[] = [];
    page.on("response", (r) => {
      if (r.url().includes("/gateway/") && (r.status() >= 500 || r.status() === 403 || r.status() === 401)) {
        failures.push(`${r.status()} ${r.url()}`);
      }
    });
    for (const [link, heading] of screens) {
      await page.getByRole("navigation", { name: "Seções" }).getByRole("link", { name: link }).click();
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await page.waitForLoadState("networkidle");
    }
    expect(failures).toEqual([]);
  });

  test("nenhum botão de escrita aparece", async ({ page }) => {
    for (const path of ["/tenants", "/alerts", "/plans", "/risk-catalog"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(
        page.getByRole("button", { name: /criar|novo|editar|excluir|confirmar|reprocessar/i }),
      ).toHaveCount(0);
    }
  });

  test("renova o token num 401 e repete a requisição", async ({ page }) => {
    let rejected = false;
    await page.route("**/gateway/v1/tenants-billing/plans*", async (route) => {
      if (!rejected) {
        rejected = true;
        await route.fulfill({ status: 401, body: "" });
      } else {
        await route.continue();
      }
    });
    const renewal = page.waitForRequest(
      (r) => r.url().includes("/protocol/openid-connect/token") && r.method() === "POST",
    );
    await page.goto("/plans");
    await renewal;
    await expect(page.getByRole("table", { name: "Planos" })).toBeVisible();
    await expect(page.getByText("Sua sessão expirou.")).toHaveCount(0);
  });

  test("tokens ficam só no sessionStorage", async ({ page }) => {
    const local = await page.evaluate(() => JSON.stringify(window.localStorage));
    const session = await page.evaluate(() => Object.keys(window.sessionStorage));
    expect(local).not.toMatch(/access_token|refresh_token/);
    expect(session.some((k) => k.startsWith("oidc.user:"))).toBe(true);
  });

  test("Sair encerra a sessão no Keycloak", async ({ page }) => {
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page.locator("#username")).toBeVisible();
  });
});

test.describe("sem Platform.Read", () => {
  const user = process.env.E2E_NO_ROLE_USER;
  const password = process.env.E2E_NO_ROLE_PASSWORD;
  test.skip(!user || !password, "defina E2E_NO_ROLE_USER e E2E_NO_ROLE_PASSWORD");

  test("cai em /unauthorized e não chama as APIs", async ({ page }) => {
    const apiCalls: string[] = [];
    page.on("request", (r) => r.url().includes("/gateway/") && apiCalls.push(r.url()));
    await login(page, user!, password!, "/tenants");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Acesso não autorizado" })).toBeVisible();
    expect(apiCalls).toEqual([]);
  });
});
