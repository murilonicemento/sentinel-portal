import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { mergeAnalytics, type AnalyticsReport } from "@/api/reporting";
import { renderApp } from "@/test/render";

const report = (over: Partial<AnalyticsReport>): AnalyticsReport => ({
  tenantId: "t",
  processedEvents: 0,
  alertCount: 0,
  successfulDeliveries: 0,
  failedDeliveries: 0,
  averageRiskScore: 0,
  maxRiskScore: 0,
  deliveryRate: 0,
  failureRate: 0,
  regions: [],
  channels: [],
  severities: [],
  timeSeries: [],
  ...over,
});

describe("mergeAnalytics", () => {
  it("soma por chave e pondera o score médio pelos alertas", () => {
    const m = mergeAnalytics([
      report({
        tenantId: "a",
        processedEvents: 10,
        alertCount: 1,
        averageRiskScore: 0.9,
        maxRiskScore: 0.9,
        timeSeries: [{ key: "2026-12-25", count: 4 }],
        channels: [{ key: "Sms", count: 2 }],
      }),
      report({
        tenantId: "b",
        processedEvents: 5,
        alertCount: 3,
        averageRiskScore: 0.5,
        maxRiskScore: 0.7,
        timeSeries: [
          { key: "2026-12-25", count: 1 },
          { key: "2026-12-26", count: 2 },
        ],
        channels: [{ key: "Sms", count: 1 }],
      }),
      report({ tenantId: "c" }),
    ]);
    expect(m.processedEvents).toBe(15);
    expect(m.alertCount).toBe(4);
    expect(m.averageRiskScore).toBeCloseTo((0.9 + 3 * 0.5) / 4);
    expect(m.maxRiskScore).toBe(0.9);
    expect(m.timeSeries).toEqual([
      { key: "2026-12-25", count: 5 },
      { key: "2026-12-26", count: 2 },
    ]);
    expect(m.channels).toEqual([{ key: "Sms", count: 3 }]);
    expect(m.byTenant.map((t) => t.tenantId)).toEqual(["a", "b", "c"]);
  });

  it("sem alertas, o score fica vazio em vez de zero", () => {
    expect(mergeAnalytics([report({})]).averageRiskScore).toBeNull();
  });
});

describe("Painel analítico", () => {
  it("monta os gráficos com os exemplos do contrato e troca o período pela URL", async () => {
    const { router } = renderApp("/analytics");
    expect(await screen.findByRole("heading", { name: "Painel analítico" })).toBeInTheDocument();
    expect(await screen.findByText("Eventos por dia")).toBeInTheDocument();
    expect(screen.getByText("Entregas por canal")).toBeInTheDocument();
    expect(screen.getByText("Uso da cota de eventos")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "30 dias" })).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByRole("button", { name: "7 dias" }));
    expect(router.state.location.search).toEqual({ days: 7 });
    expect(screen.getByRole("button", { name: "7 dias" })).toHaveAttribute("aria-pressed", "true");
  });

  it("período inválido na URL volta ao padrão", async () => {
    renderApp("/analytics?days=12");
    expect(await screen.findByRole("button", { name: "30 dias" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("Tema", () => {
  it("o botão do cabeçalho alterna entre claro e escuro e grava a escolha", async () => {
    document.documentElement.setAttribute("data-theme", "light");
    renderApp("/plans");
    await userEvent.click(await screen.findByRole("button", { name: "Usar tema escuro" }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem("sentinel:theme")).toBe("dark");
    await userEvent.click(screen.getByRole("button", { name: "Usar tema claro" }));
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(localStorage.getItem("sentinel:theme")).toBe("light");
    localStorage.clear();
  });
});
