import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/test/server";
import { contractExample, pageOf, problem } from "@/test/contracts";
import { renderApp } from "@/test/render";
import { validateAuditRange } from "./AuditExplorer";

const RECORDS = "*/gateway/v1/audit-compliance/records";

describe("validateAuditRange", () => {
  it("aceita até 90 dias e recusa intervalos invertidos ou maiores", () => {
    expect(validateAuditRange("2026-01-01T00:00:00Z", "2026-04-01T00:00:00Z")).toBeUndefined();
    expect(validateAuditRange("2026-01-01T00:00:00Z", "2026-04-01T00:00:01Z")).toMatch(/90 dias/);
    expect(validateAuditRange("2026-01-02T00:00:00Z", "2026-01-01T00:00:00Z")).toMatch(/depois do início/);
    expect(validateAuditRange("x", "y")).toMatch(/Informe/);
  });
});

describe("Auditoria", () => {
  it("sem escopo não consulta", async () => {
    let calls = 0;
    server.use(http.get(RECORDS, () => (calls++, pageOf([]))));
    renderApp("/audit");
    expect(await screen.findByText(/Escolha um tenant ou o escopo da plataforma/)).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it("escopo Plataforma vira X-Tenant-Id: platform, com período padrão de 7 dias", async () => {
    let header: string | null = null;
    let query = new URLSearchParams();
    server.use(
      http.get(
        RECORDS,
        ({ request }) => (
          (header = request.headers.get("X-Tenant-Id")),
          (query = new URL(request.url).searchParams),
          pageOf([])
        ),
      ),
    );
    renderApp("/audit");
    await userEvent.selectOptions(await screen.findByLabelText("Escopo (X-Tenant-Id)"), "platform");
    await screen.findByText("Nenhum registro de auditoria no período com esses filtros.");
    expect(header).toBe("platform");
    const days = (Date.parse(query.get("to")!) - Date.parse(query.get("from")!)) / 86_400_000;
    expect(days).toBeCloseTo(7, 1);
  });

  it("período acima de 90 dias é recusado antes de chamar", async () => {
    let calls = 0;
    server.use(http.get(RECORDS, () => (calls++, pageOf([]))));
    renderApp("/audit?scope=platform&from=2026-01-01T00:00:00Z&to=2026-06-01T00:00:00Z");
    expect(await screen.findByText("O período pode ter no máximo 90 dias.")).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it("filtros de texto só vão para a consulta ao aplicar", async () => {
    const queries: string[] = [];
    server.use(http.get(RECORDS, ({ request }) => (queries.push(new URL(request.url).search), pageOf([]))));
    renderApp("/audit?scope=platform");
    await screen.findByText("Nenhum registro de auditoria no período com esses filtros.");
    await userEvent.type(screen.getByLabelText("Serviço de origem"), "tenants-billing");
    expect(queries.some((q) => q.includes("sourceService"))).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Aplicar" }));
    await screen.findByText("Nenhum registro de auditoria no período com esses filtros.");
    expect(queries.at(-1)).toContain("sourceService=tenants-billing");
  });

  it("429 é repetido uma vez depois do Retry-After", async () => {
    let calls = 0;
    server.use(
      http.get(RECORDS, () =>
        ++calls === 1 ? problem(429, { code: "RATE_LIMITED" }, { "Retry-After": "0" }) : pageOf([]),
      ),
    );
    renderApp("/audit?scope=platform");
    expect(
      await screen.findByText("Nenhum registro de auditoria no período com esses filtros."),
    ).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it("dois 429 seguidos mostram a mensagem de limite", async () => {
    server.use(http.get(RECORDS, () => problem(429, {}, { "Retry-After": "0" })));
    renderApp("/audit?scope=platform");
    expect(await screen.findByText("Muitas requisições.")).toBeInTheDocument();
  });

  it("detalhe: selo de integridade, metadados como texto e estados ocultos", async () => {
    const list = contractExample<{ data: { items: { id: string; eventType: string }[] } }>(
      "get",
      "/api/v1/audit-compliance/records",
    );
    const id = list.data.items[0]!.id;
    server.use(
      http.get(`${RECORDS}/:id`, () =>
        HttpResponse.json({
          data: {
            ...contractExample<{ data: object }>("get", "/api/v1/audit-compliance/records/{id}").data,
            metadata: { note: "<script>alert(1)</script>" },
            beforeState: null,
            afterState: null,
            statesRedacted: true,
            integrityVerified: false,
          },
        }),
      ),
    );
    renderApp(`/audit?scope=platform&record=${id}`);
    expect(await screen.findByText(/Falha na verificação de integridade/)).toBeInTheDocument();
    expect(screen.getByText("Estados ocultos para o seu perfil.")).toBeInTheDocument();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
    expect(document.querySelector("script")).toBeNull();
  });
});
