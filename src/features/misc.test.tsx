import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/test/server";
import { authState, signedIn } from "@/test/auth";
import { pageOf } from "@/test/contracts";
import { renderApp } from "@/test/render";

const event = (id: string, eventType: string, tenantId = "8b0f3c5e-2d47-4f0e-9c52-6f1d2a7b9e10") => ({
  eventId: id,
  collectionId: "a9d0",
  tenantId,
  domain: "Disaster",
  eventType,
  intensity: 5.4,
  latitude: -22.91,
  longitude: -43.18,
  collectedAt: "2026-12-26T12:40:00Z",
});

describe("Acesso", () => {
  it("sem Platform.Read cai em /unauthorized e não chama as APIs", async () => {
    authState.current = signedIn(["Alerts.Read"]);
    let calls = 0;
    server.events.on("request:start", () => void calls++);
    const { router } = renderApp("/tenants");
    expect(await screen.findByRole("heading", { name: "Acesso não autorizado" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/unauthorized");
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
    expect(calls).toBe(0);
    server.events.removeAllListeners();
  });

  it("com papéis de escrita mostra o aviso e o portal continua de leitura", async () => {
    authState.current = signedIn(["Platform.Read", "Tenants.Write"]);
    renderApp("/plans");
    expect(await screen.findByText(/também tem papéis de escrita \(Tenants.Write\)/)).toBeInTheDocument();
    expect(screen.getByTestId("username")).toHaveTextContent("sentinel-platform-reader");
    expect(screen.getByRole("link", { name: /Grafana/ })).toHaveAttribute("href", "http://localhost:3000");
  });

  it("rota desconhecida mostra página não encontrada", async () => {
    renderApp("/nao-existe");
    expect(await screen.findByText("Página não encontrada")).toBeInTheDocument();
  });
});

describe("Visão geral", () => {
  it("monta os blocos com os exemplos do contrato", async () => {
    renderApp("/");
    expect(await screen.findByText("Tenants ativos")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Alertas disparados" })).toBeInTheDocument();
    expect(screen.getByText("Eventos nas últimas 24 h")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Eventos por tipo · 24 h" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver alertas disparados/ })).toHaveAttribute(
      "href",
      "/alerts?status=Triggered",
    );
    expect(await screen.findByText("Tenants perto do limite")).toBeInTheDocument();
  });
});

describe("Eventos detectados", () => {
  it("filtro de tipo vale só para a página carregada", async () => {
    server.use(
      http.get("*/gateway/v1/ingestion/detected-events", () =>
        pageOf([event("e1", "Earthquake"), event("e2", "Rainfall")]),
      ),
    );
    renderApp("/events");
    const table = await screen.findByRole("table", { name: "Eventos detectados" });
    // Os tipos chegam em inglês e aparecem em pt-BR.
    await within(table).findByText("Chuva intensa");
    const filters = screen.getByRole("group", { name: "Filtrar os itens desta página" });
    await userEvent.selectOptions(within(filters).getByLabelText("Tipo"), "Earthquake");
    expect(within(table).queryByText("Chuva intensa")).not.toBeInTheDocument();
    expect(within(table).getByText("Terremoto")).toBeInTheDocument();
    // Com um filtro ativo, "Limpar filtros" volta para a página inteira.
    await userEvent.click(within(filters).getByRole("button", { name: /Limpar filtros/ }));
    expect(await within(table).findByText("Chuva intensa")).toBeInTheDocument();
  });

  it("painel do evento leva às avaliações da célula truncada", async () => {
    server.use(http.get("*/gateway/v1/ingestion/detected-events", () => pageOf([event("e1", "Earthquake")])));
    renderApp("/events?event=e1");
    const link = await screen.findByRole("link", { name: /Avaliações desta célula \(-22, -43\)/ });
    expect(link).toHaveAttribute("href", "/risk-evaluations?lat=-22&lon=-43");
  });

  it("estatísticas usam initialDate e endDate", async () => {
    let query = new URLSearchParams();
    server.use(
      http.get("*/gateway/v1/ingestion/detected-events/statistics", ({ request }) => {
        query = new URL(request.url).searchParams;
        return HttpResponse.json({
          data: {
            totalEvents: 1240,
            totalByType: { Earthquake: 40, Rainfall: 1200 },
            minIntensity: 0.2,
            maxIntensity: 7.1,
            averageIntensity: 2.3,
          },
        });
      }),
    );
    renderApp("/events?statsFrom=2026-12-01T00:00:00.000Z&statsTo=2026-12-02T00:00:00.000Z");
    expect(await screen.findByText("1.240")).toBeInTheDocument();
    expect(query.get("initialDate")).toBe("2026-12-01T00:00:00.000Z");
    expect(query.get("endDate")).toBe("2026-12-02T00:00:00.000Z");
  });
});

describe("Risco", () => {
  it("avaliações truncam a coordenada informada", async () => {
    let query = new URLSearchParams();
    server.use(
      http.get(
        "*/gateway/v1/risk-evaluation/evaluations",
        ({ request }) => ((query = new URL(request.url).searchParams), pageOf([])),
      ),
    );
    const { router } = renderApp("/risk-evaluations");
    await userEvent.type(await screen.findByLabelText("Latitude (inteira)"), "-22,9");
    await userEvent.type(screen.getByLabelText("Longitude (inteira)"), "-43.7");
    await userEvent.click(screen.getByRole("button", { name: "Consultar" }));
    expect(await screen.findByText("Nenhuma avaliação na célula -22, -43.")).toBeInTheDocument();
    expect(query.get("latitude")).toBe("-22");
    expect(query.get("longitude")).toBe("-43");
    expect(router.state.location.search).toMatchObject({ lat: -22, lon: -43 });
  });

  it("matriz de risco vira grade colorida com texto", async () => {
    server.use(
      http.get("*/gateway/v1/risk-catalog/risk-matrix-entries", () =>
        pageOf([
          { eventTypeCode: "FLOOD", severityLevel: "High", riskLevel: "Critical", version: 3 },
          { eventTypeCode: "FLOOD", severityLevel: "Low", riskLevel: "Low", version: 3 },
        ]),
      ),
    );
    renderApp("/risk-catalog?tab=matrix");
    const grid = await screen.findByRole("table", { name: /Tipo de evento × severidade/ });
    const row = within(grid).getByRole("row", { name: /FLOOD/ });
    expect(within(row).getByText("Crítico")).toBeInTheDocument();
    expect(within(grid).getByText(/versão v3/)).toBeInTheDocument();
  });

  it("curva IDF 404 mostra não encontrado", async () => {
    server.use(
      http.get("*/gateway/v1/risk-catalog/idf-curves", () =>
        HttpResponse.json({ status: 404, traceId: "t" }, { status: 404 }),
      ),
    );
    renderApp("/risk-catalog?tab=idf&code=FLOOD&years=10");
    expect(await screen.findByText("Não encontrado.")).toBeInTheDocument();
  });
});
