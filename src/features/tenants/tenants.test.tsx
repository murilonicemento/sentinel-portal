import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/test/server";
import { contractExample, pageOf, problem } from "@/test/contracts";
import { renderApp } from "@/test/render";

const TENANTS = "*/gateway/v1/tenants-billing/tenants";
const tenant = {
  id: "8b0f3c5e-2d47-4f0e-9c52-6f1d2a7b9e10",
  name: "Defesa Civil de Petrópolis",
  planId: "0c7f0000-0000-4000-8000-000000000001",
  status: "Active",
  region: "RJ-PETROPOLIS",
  timeZone: "America/Sao_Paulo",
  createdAt: "2026-11-02T13:00:00Z",
  updatedAt: "2026-12-20T09:30:00Z",
};

describe("Tenants", () => {
  it("lista com o exemplo do contrato", async () => {
    const example = contractExample<{ data: { items: { name: string }[] } }>(
      "get",
      "/api/v1/tenants-billing/tenants",
    );
    renderApp("/tenants");
    const table = await screen.findByRole("table", { name: "Tenants" });
    expect(await within(table).findAllByRole("link", { name: example.data.items[0]!.name })).not.toHaveLength(
      0,
    );
  });

  it("mostra nome do plano cruzado, status em texto e criado em no fuso do tenant", async () => {
    server.use(
      http.get(TENANTS, () => pageOf([tenant])),
      http.get("*/gateway/v1/tenants-billing/plans", () =>
        pageOf([
          {
            id: tenant.planId,
            name: "Municipal",
            maxEventsPerMonth: 1,
            maxAlertsPerMonth: 1,
            maxApiRequestsPerMonth: 1,
            maxChannelsPerMonth: 1,
            softLimitPercentage: 80,
            hardLimitPercentage: 100,
            isActive: true,
          },
        ]),
      ),
    );
    renderApp("/tenants");
    const row = (await screen.findByRole("link", { name: tenant.name })).closest("tr")!;
    expect(within(row).getByText("Ativo")).toBeInTheDocument();
    expect(await within(row).findByText("Municipal")).toBeInTheDocument();
    expect(within(row).getByText("02/11/2026 10:00 GMT-3")).toBeInTheDocument();
  });

  it("filtro de status vai para a URL e para a consulta", async () => {
    const statuses: (string | null)[] = [];
    server.use(
      http.get(TENANTS, ({ request }) => {
        const u = new URL(request.url);
        if (u.searchParams.get("pageSize") !== "50") statuses.push(u.searchParams.get("status"));
        return pageOf([]);
      }),
    );
    const { router } = renderApp("/tenants");
    await screen.findByText("Nenhum tenant cadastrado.");
    await userEvent.selectOptions(screen.getByLabelText("Status"), "Suspended");
    await screen.findByText("Nenhum tenant com status suspenso.");
    expect(router.state.location.search).toMatchObject({ status: "Suspended" });
    expect(statuses).toContain("Suspended");
  });

  it("busca por nome sem acento sobre a lista completa e vai para a URL", async () => {
    const other = {
      ...tenant,
      id: "1b0f3c5e-2d47-4f0e-9c52-6f1d2a7b9e11",
      name: "Prefeitura de Recife",
      region: "PE-RECIFE",
    };
    server.use(http.get(TENANTS, () => pageOf([tenant, other])));
    const { router } = renderApp("/tenants");
    const table = await screen.findByRole("table", { name: "Tenants" });
    await within(table).findByRole("link", { name: other.name });
    await userEvent.type(screen.getByLabelText("Buscar"), "petropolis");
    await waitFor(() =>
      expect(within(table).queryByRole("link", { name: other.name })).not.toBeInTheDocument(),
    );
    expect(within(table).getByRole("link", { name: tenant.name })).toBeInTheDocument();
    expect(router.state.location.search).toMatchObject({ q: "petropolis" });
    await userEvent.click(screen.getByRole("button", { name: /Limpar filtros/ }));
    expect(await within(table).findByRole("link", { name: other.name })).toBeInTheDocument();
    expect(screen.getByLabelText("Buscar")).toHaveValue("");
  });

  it("paginação do servidor usa page e pageSize da URL", async () => {
    let query = "";
    server.use(
      http.get(TENANTS, ({ request }) => {
        const u = new URL(request.url);
        if (u.searchParams.get("pageSize") !== "50") query = u.search;
        return pageOf([tenant], { page: 2, pageSize: 25, totalItems: 60, totalPages: 3 });
      }),
    );
    renderApp("/tenants?page=2&pageSize=25");
    expect(await screen.findByText("Página 2 de 3")).toBeInTheDocument();
    expect(query).toContain("page=2");
    expect(query).toContain("pageSize=25");
  });

  it("ignora valores inválidos na URL", async () => {
    let query = "";
    server.use(http.get(TENANTS, ({ request }) => ((query = new URL(request.url).search), pageOf([]))));
    renderApp("/tenants?page=-3&pageSize=500&status=Hacked");
    await screen.findByText("Nenhum tenant cadastrado.");
    expect(query).not.toContain("status=");
    expect(query).not.toContain("pageSize=500");
  });

  it("400 mostra os erros junto ao filtro", async () => {
    server.use(
      http.get(TENANTS, ({ request }) =>
        new URL(request.url).searchParams.get("pageSize") === "50"
          ? pageOf([])
          : problem(400, {
              code: "VALIDATION_ERROR",
              detail: "One or more fields are invalid.",
              errors: { status: ["Status inválido."] },
            }),
      ),
    );
    renderApp("/tenants?status=Active");
    expect(await screen.findByText("Status inválido.")).toBeInTheDocument();
    expect(screen.getByText("A consulta foi recusada.")).toBeInTheDocument();
  });

  it("500 mostra mensagem genérica, traceId e Tentar de novo", async () => {
    let calls = 0;
    server.use(
      http.get(TENANTS, ({ request }) => {
        if (new URL(request.url).searchParams.get("pageSize") === "50") return pageOf([]);
        return ++calls === 1
          ? problem(500, { detail: "NullReferenceException at Foo.Bar()" })
          : pageOf([tenant]);
      }),
    );
    renderApp("/tenants");
    expect(await screen.findByText("O servidor não conseguiu responder.")).toBeInTheDocument();
    expect(screen.getByText("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01")).toBeInTheDocument();
    expect(screen.queryByText(/NullReferenceException/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByRole("link", { name: tenant.name })).toBeInTheDocument();
  });
});

describe("Detalhe do tenant", () => {
  const base = `*/gateway/v1/tenants-billing/tenants/${tenant.id}`;

  it("404 mostra não encontrado", async () => {
    server.use(http.get(base, () => problem(404, { code: "TENANT_NOT_FOUND", detail: "Tenant not found." })));
    renderApp(`/tenants/${tenant.id}`);
    expect(await screen.findByText("Não encontrado.")).toBeInTheDocument();
  });

  it("403 mostra sem permissão, sem Tentar de novo", async () => {
    server.use(http.get(base, () => problem(403, { code: "TENANT_ACCESS_DENIED" })));
    renderApp(`/tenants/${tenant.id}`);
    expect(await screen.findByText("Sem permissão para este recurso.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).not.toBeInTheDocument();
  });

  it("aba cota mostra as quatro barras e o aviso de bloqueio", async () => {
    server.use(
      http.get(base, () => HttpResponse.json({ data: tenant })),
      http.get(`${base}/quota`, () =>
        HttpResponse.json({
          data: {
            tenantId: tenant.id,
            period: "2026-12",
            status: "HardLimit",
            events: { used: 10000, limit: 10000, percentage: 100, status: "HardLimit" },
            alerts: { used: 12, limit: 100, percentage: 12, status: "WithinLimit" },
            apiRequests: { used: 950, limit: 50000, percentage: 1.9, status: "WithinLimit" },
            channels: { used: 410, limit: 500, percentage: 82, status: "SoftLimit" },
          },
        }),
      ),
    );
    renderApp(`/tenants/${tenant.id}?tab=quota`);
    expect(await screen.findAllByRole("progressbar")).toHaveLength(4);
    expect(screen.getByRole("progressbar", { name: "Eventos" })).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByText(/a ingestão recusa novas coletas/)).toBeInTheDocument();
    expect(screen.getByText("2026-12")).toBeInTheDocument();
  });

  it("aba auditoria fixa o X-Tenant-Id no tenant", async () => {
    let header: string | null = null;
    server.use(
      http.get(base, () => HttpResponse.json({ data: tenant })),
      http.get(
        "*/gateway/v1/audit-compliance/records",
        ({ request }) => ((header = request.headers.get("X-Tenant-Id")), pageOf([])),
      ),
    );
    renderApp(`/tenants/${tenant.id}?tab=audit`);
    await screen.findByText("Nenhum registro de auditoria no período com esses filtros.");
    expect(header).toBe(tenant.id);
    expect(screen.queryByLabelText("Escopo (X-Tenant-Id)")).not.toBeInTheDocument();
  });

  it("aba relatórios mostra resumo e análise do contrato", async () => {
    server.use(http.get(base, () => HttpResponse.json({ data: tenant })));
    renderApp(`/tenants/${tenant.id}?tab=reports`);
    expect(await screen.findByText("Eventos processados")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Taxa de entrega")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /Baixar CSV/ })).toBeEnabled();
  });
});
