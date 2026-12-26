import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/test/server";
import { pageOf, problem } from "@/test/contracts";
import { renderApp } from "@/test/render";

const WINDOWS = "*/gateway/v1/alert-orchestrator/alert-windows";
const windowId = "3fa85f64-5717-4562-b3fc-2c963f66afa6";
const alertWindow = {
  id: windowId,
  region: "RJ-PETROPOLIS",
  riskType: "Flood",
  tenantId: null,
  openedAt: "2026-12-26T12:00:00Z",
  expiresAt: "2099-12-26T13:00:00Z",
  status: "Triggered",
  threshold: 0.7,
  signalCount: 1,
  triggeredAt: "2026-12-26T12:20:00Z",
  finalRiskScore: 0.857,
  signals: [
    {
      source: "Sensor",
      timestamp: "2026-12-26T12:19:00Z",
      eventId: "f1c2aaaa-0000-4000-8000-000000000000",
      riskScore: 0.9,
      riskType: "Flood",
    },
  ],
  confirmedAt: null,
  escalationLevel: "Level2",
};

describe("Alertas", () => {
  it("começa em status=Triggered, porque a API exige status ou região", async () => {
    let query = "";
    server.use(
      http.get(WINDOWS, ({ request }) => ((query = new URL(request.url).search), pageOf([alertWindow]))),
    );
    renderApp("/alerts");
    const row = (await screen.findByText("RJ-PETROPOLIS")).closest("tr")!;
    expect(query).toContain("status=Triggered");
    expect(within(row).getByText("Disparada")).toBeInTheDocument();
    expect(within(row).getByText("Nível 2")).toBeInTheDocument();
    expect(within(row).getByText("0,86")).toBeInTheDocument();
    expect(within(row).getByText("Plataforma")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /confirmar/i })).not.toBeInTheDocument();
  });

  it("com região escolhida, Todos os status manda só a região", async () => {
    const queries: string[] = [];
    server.use(http.get(WINDOWS, ({ request }) => (queries.push(new URL(request.url).search), pageOf([]))));
    renderApp("/alerts?region=RJ-PETROPOLIS&status=all");
    await screen.findByText("Nenhuma janela de alerta com esses filtros.");
    expect(queries.at(-1)).toContain("region=RJ-PETROPOLIS");
    expect(queries.at(-1)).not.toContain("status=");
  });

  it("vazio com Triggered tem mensagem específica", async () => {
    server.use(http.get(WINDOWS, () => pageOf([])));
    renderApp("/alerts");
    expect(await screen.findByText("Nenhum alerta disparado agora.")).toBeInTheDocument();
  });

  it("mudar o status vai para a URL", async () => {
    server.use(http.get(WINDOWS, () => pageOf([])));
    const { router } = renderApp("/alerts");
    await screen.findByText("Nenhum alerta disparado agora.");
    await userEvent.selectOptions(screen.getByLabelText("Status"), "Open");
    expect(router.state.location.search).toMatchObject({ status: "Open" });
  });
});

describe("Detalhe do alerta", () => {
  it("mostra sinais e as entregas de cada nível até o escalonamento atual", async () => {
    const attemptPaths: string[] = [];
    server.use(
      http.get(`${WINDOWS}/:id`, () => HttpResponse.json({ data: alertWindow })),
      http.get("*/gateway/v1/channels/notifications/:eventId/attempts", ({ request, params }) => {
        attemptPaths.push(new URL(request.url).pathname);
        return params.eventId === "alert:3fa85f6457174562b3fc2c963f66afa6:2"
          ? pageOf([
              {
                attemptId: "c0d1",
                eventId: String(params.eventId),
                tenantId: null,
                channel: "Sms",
                provider: "Twilio",
                status: "Failed",
                attemptCount: 2,
                errorMessage: "<img src=x onerror=alert(1)>",
                timestamp: "2026-12-26T12:20:05Z",
              },
            ])
          : pageOf([]);
      }),
    );
    renderApp(`/alerts/${windowId}`);
    expect(await screen.findByRole("heading", { name: "Inundação · RJ-PETROPOLIS" })).toBeInTheDocument();
    expect(await screen.findByText("alert:3fa85f6457174562b3fc2c963f66afa6:1")).toBeInTheDocument();
    expect(screen.getByText("alert:3fa85f6457174562b3fc2c963f66afa6:2")).toBeInTheDocument();
    expect(screen.queryByText("alert:3fa85f6457174562b3fc2c963f66afa6:3")).not.toBeInTheDocument();
    // Mensagem do provedor aparece como texto, sem virar HTML.
    expect(await screen.findByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(document.querySelector("img[src=x]")).toBeNull();
    expect(attemptPaths).toContain(
      "/gateway/v1/channels/notifications/alert%3A3fa85f6457174562b3fc2c963f66afa6%3A2/attempts",
    );
    expect(screen.getByText("Sensor")).toBeInTheDocument();
  });

  it("antes do disparo não consulta entregas", async () => {
    server.use(
      http.get(`${WINDOWS}/:id`, () =>
        HttpResponse.json({
          data: { ...alertWindow, status: "Open", escalationLevel: null, triggeredAt: null },
        }),
      ),
    );
    renderApp(`/alerts/${windowId}`);
    expect(await screen.findByText("A janela ainda não disparou: não há notificações.")).toBeInTheDocument();
  });

  it("404 mostra não encontrado", async () => {
    server.use(http.get(`${WINDOWS}/:id`, () => problem(404, { code: "ALERT_WINDOW_NOT_FOUND" })));
    renderApp(`/alerts/${windowId}`);
    expect(await screen.findByText("Não encontrado.")).toBeInTheDocument();
  });
});

describe("Notificações", () => {
  it("um id de janela vira os três eventId de nível", async () => {
    const ids: string[] = [];
    server.use(
      http.get(
        "*/gateway/v1/channels/notifications/:eventId/attempts",
        ({ params }) => (ids.push(String(params.eventId)), pageOf([])),
      ),
    );
    renderApp("/notifications");
    await userEvent.type(await screen.findByLabelText("eventId ou id da janela de alerta"), windowId);
    await userEvent.click(screen.getByRole("button", { name: "Consultar" }));
    expect(await screen.findAllByText("Nenhuma tentativa de entrega para esta notificação.")).toHaveLength(3);
    expect(ids.sort()).toEqual([1, 2, 3].map((n) => `alert:3fa85f6457174562b3fc2c963f66afa6:${n}`));
  });

  it("um eventId é consultado como está e mostra o exemplo do contrato", async () => {
    renderApp("/notifications?q=alert%3Aabc%3A1");
    expect(
      await screen.findByRole("table", { name: /Tentativas de entrega de alert:abc:1/ }),
    ).toBeInTheDocument();
  });
});
