import { http, HttpResponse, type HttpHandler } from "msw";
import alertOrchestrator from "../../contracts/alert-orchestrator.v1.json";
import auditCompliance from "../../contracts/audit-compliance.v1.json";
import channels from "../../contracts/channels.v1.json";
import geospatial from "../../contracts/geospatial.v1.json";
import ingestion from "../../contracts/ingestion.v1.json";
import reporting from "../../contracts/reporting.v1.json";
import riskCatalog from "../../contracts/risk-catalog.v1.json";
import riskEvaluation from "../../contracts/risk-evaluation.v1.json";
import tenantsBilling from "../../contracts/tenants-billing.v1.json";

interface Operation {
  responses: Record<string, { content?: Record<string, { example?: unknown }> }>;
}
interface Contract {
  paths: Record<string, Record<string, Operation>>;
}

const contracts = [
  alertOrchestrator,
  auditCompliance,
  channels,
  geospatial,
  ingestion,
  reporting,
  riskCatalog,
  riskEvaluation,
  tenantsBilling,
] as unknown as Contract[];

/** Caminho do OpenAPI (/api/v1/...) para o padrão do gateway no MSW (*\/gateway/v1/...). */
export const gatewayPattern = (openApiPath: string) =>
  `*${openApiPath.replace(/^\/api\/v1/, "/gateway/v1").replace(/\{([^}]+)\}/g, ":$1")}`;

/** Exemplo de uma resposta do contrato (ADR-0018: cada operação tem um exemplo). */
export function contractExample<T = unknown>(method: string, openApiPath: string, status = "200"): T {
  for (const c of contracts) {
    const op = c.paths[openApiPath]?.[method.toLowerCase()];
    const content = op?.responses[status]?.content;
    if (content) {
      const example = Object.values(content).find((x) => x.example !== undefined)?.example;
      if (example !== undefined) return structuredClone(example) as T;
    }
  }
  throw new Error(`Sem exemplo ${status} para ${method} ${openApiPath} nos contratos`);
}

/** Um handler por operação de leitura dos contratos, respondendo o exemplo 200. */
export function contractHandlers(): HttpHandler[] {
  const handlers: HttpHandler[] = [];
  for (const c of contracts) {
    for (const [path, ops] of Object.entries(c.paths)) {
      for (const [method, op] of Object.entries(ops)) {
        const isRead = method === "get" || path.includes("/events/search-by-");
        const content = op.responses["200"]?.content ?? {};
        const entry = Object.entries(content).find(([, x]) => x.example !== undefined);
        if (!isRead || !entry) continue;
        const [type, { example }] = entry;
        const respond = () =>
          type.includes("json")
            ? HttpResponse.json(structuredClone(example) as object)
            : new HttpResponse(String(example), { headers: { "Content-Type": type } });
        handlers.push(
          method === "get"
            ? http.get(gatewayPattern(path), respond)
            : http.post(gatewayPattern(path), respond),
        );
      }
    }
  }
  return handlers;
}

/** Problem Details no formato do backend. */
export function problem(
  status: number,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) {
  return HttpResponse.json(
    {
      type: "about:blank",
      title:
        {
          400: "Bad Request",
          403: "Forbidden",
          404: "Not Found",
          429: "Too Many Requests",
          500: "Internal Server Error",
        }[status] ?? "Error",
      status,
      traceId: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
      ...extra,
    },
    { status, headers: { "Content-Type": "application/problem+json", ...headers } },
  );
}

/** Envelope ResponseBaseDTO de uma página. */
export const pageOf = <T>(
  items: T[],
  extra: Partial<{ page: number; pageSize: number; totalItems: number; totalPages: number }> = {},
) =>
  HttpResponse.json({
    statusCode: 200,
    success: true,
    data: {
      items,
      page: 1,
      pageSize: 10,
      totalItems: items.length,
      totalPages: items.length ? 1 : 0,
      ...extra,
    },
  });
