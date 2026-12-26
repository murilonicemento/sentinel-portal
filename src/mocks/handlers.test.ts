import { describe, expect, it } from "vitest";
import { server } from "@/test/server";
import { alertWindows, auditRecords, deliveryAttempts, tenants } from "./data";
import { apiHandlers } from "./handlers";

/** A API falsa do `pnpm dev:mock` segue as mesmas regras do backend que a SPA respeita. */
const get = async (path: string, headers: Record<string, string> = {}) => {
  const res = await fetch(`http://localhost:3000/gateway/v1${path}`, { headers });
  return {
    status: res.status,
    body: (await res.json()) as {
      data?: Record<string, unknown>;
      code?: string;
      errors?: Record<string, string[]>;
    },
  };
};

describe("API falsa", () => {
  beforeEach(() => server.use(...apiHandlers));

  it("pagina com o envelope e recusa pageSize acima de 50", async () => {
    const ok = await get("/tenants-billing/tenants?page=1&pageSize=3");
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ page: 1, pageSize: 3, totalItems: tenants.length });
    const bad = await get("/tenants-billing/tenants?pageSize=51");
    expect(bad).toMatchObject({ status: 400, body: { code: "VALIDATION_ERROR" } });
    expect(bad.body.errors?.pageSize).toBeDefined();
  });

  it("alertas exigem region ou status", async () => {
    expect((await get("/alert-orchestrator/alert-windows")).status).toBe(400);
    const triggered = await get("/alert-orchestrator/alert-windows?status=Triggered&pageSize=50");
    expect(triggered.body.data?.totalItems).toBe(alertWindows.filter((w) => w.status === "Triggered").length);
  });

  it("auditoria exige X-Tenant-Id e período de até 90 dias", async () => {
    const from = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const to = new Date().toISOString();
    expect((await get(`/audit-compliance/records?from=${from}&to=${to}`)).body.code).toBe(
      "TENANT_CONTEXT_REQUIRED",
    );
    expect(
      (await get(`/audit-compliance/records?from=${from}&to=${to}`, { "X-Tenant-Id": "x" })).body.code,
    ).toBe("INVALID_TENANT_CONTEXT");
    const longRange = await get(
      `/audit-compliance/records?from=2026-01-01T00:00:00Z&to=2026-06-01T00:00:00Z`,
      { "X-Tenant-Id": "platform" },
    );
    expect(longRange.status).toBe(400);
    const platform = await get(`/audit-compliance/records?from=${from}&to=${to}&pageSize=50`, {
      "X-Tenant-Id": "platform",
    });
    expect(platform.status).toBe(200);
    const items = platform.body.data?.items as { tenantId: string | null }[];
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((r) => r.tenantId === null)).toBe(true);
    expect(auditRecords.some((r) => r.tenantId !== null)).toBe(true);
  });

  it("entregas respondem pelo eventId codificado de um alerta disparado", async () => {
    const [eventId, attempts] = [...deliveryAttempts.entries()][0]!;
    const res = await get(`/channels/notifications/${encodeURIComponent(eventId)}/attempts?pageSize=50`);
    expect(res.body.data?.totalItems).toBe(attempts.length);
  });

  it("escritas recebem 403", async () => {
    const res = await fetch("http://localhost:3000/gateway/v1/tenants-billing/tenants", {
      method: "POST",
      body: "{}",
    });
    expect(res.status).toBe(403);
  });
});
