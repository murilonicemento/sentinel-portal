/**
 * API falsa do modo `pnpm dev:mock`, com as regras do backend que a SPA precisa respeitar:
 * paginação 1..50, region ou status obrigatório nos alertas, X-Tenant-Id e período de até 90 dias
 * na auditoria, validação das buscas geográficas e das avaliações. Erros em Problem Details.
 */
import { delay, http, HttpResponse, type HttpResponseResolver } from "msw";
import { isUuid } from "@/lib/notifications";
import { scenario } from "./scenario";
import {
  alertWindows,
  auditDetails,
  auditRecords,
  deliveryAttempts,
  detectedEvents,
  evaluations,
  eventTypes,
  geospatialEvents,
  idfCurves,
  LATEST_CATALOG_VERSION,
  plans,
  quotas,
  regions,
  riskMatrix,
  severityCriteria,
  tenants,
} from "./data";

const G = "*/gateway/v1";
const ok = (data: unknown) => HttpResponse.json({ statusCode: 200, success: true, data });

let traceSeq = 0;
function problem(
  status: number,
  code: string,
  detail: string,
  errors?: Record<string, string[]>,
  headers?: Record<string, string>,
) {
  const traceId = `00-${(++traceSeq).toString(16).padStart(32, "0")}-00f067aa0ba902b7-01`;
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
      detail,
      code,
      traceId,
      errors,
    },
    { status, headers: { "Content-Type": "application/problem+json", ...headers } },
  );
}

class Invalid extends Error {
  constructor(public errors: Record<string, string[]>) {
    super("invalid");
  }
}

function paging(url: URL) {
  const page = Number(url.searchParams.get("page") ?? 1);
  const pageSize = Number(url.searchParams.get("pageSize") ?? 10);
  const errors: Record<string, string[]> = {};
  if (!Number.isInteger(page) || page < 1) errors.page = ["The page must be greater than or equal to 1."];
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50)
    errors.pageSize = ["The pageSize must be between 1 and 50."];
  if (Object.keys(errors).length) throw new Invalid(errors);
  return { page, pageSize };
}

function paged<T>(items: T[], url: URL) {
  const { page, pageSize } = paging(url);
  const list = scenario() === "empty" ? [] : items;
  return ok({
    items: list.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    totalItems: list.length,
    totalPages: Math.ceil(list.length / pageSize),
  });
}

/** Cenário (latência, falhas aleatórias) e conversão de Invalid em 400. */
function route(
  resolver: (args: {
    request: Request;
    url: URL;
    params: Record<string, string>;
  }) => Response | Promise<Response>,
): HttpResponseResolver {
  return async ({ request, params }) => {
    const s = scenario();
    await delay(s === "slow" ? 1500 + Math.random() * 1500 : 150 + Math.random() * 250);
    if (s === "flaky") {
      const r = Math.random();
      if (r < 0.15) return problem(500, "INTERNAL_ERROR", "An unexpected error occurred.");
      if (r < 0.22)
        return problem(429, "RATE_LIMITED", "Too many requests.", undefined, { "Retry-After": "2" });
    }
    try {
      return await resolver({ request, url: new URL(request.url), params: params as Record<string, string> });
    } catch (e) {
      if (e instanceof Invalid)
        return problem(400, "VALIDATION_ERROR", "One or more fields are invalid.", e.errors);
      throw e;
    }
  };
}

const dateParam = (url: URL, name: string) => {
  const v = url.searchParams.get(name);
  if (!v) return undefined;
  const ms = Date.parse(v);
  if (Number.isNaN(ms)) throw new Invalid({ [name]: [`The ${name} must be an ISO 8601 date.`] });
  return ms;
};

/** O servidor não diferencia maiúsculas nos nomes dos parâmetros (reporting). */
const param = (url: URL, name: string) => {
  for (const [k, v] of url.searchParams) if (k.toLowerCase() === name.toLowerCase()) return v || undefined;
  return undefined;
};

const tenantOr404 = (id: string) => tenants.find((t) => t.id === id);

// ---------------------------------------------------------------- tenants-billing

const tenantsBilling = [
  http.get(
    `${G}/tenants-billing/tenants`,
    route(({ url }) => {
      const status = url.searchParams.get("status");
      if (status && !["Active", "Suspended", "Canceled", "Pending"].includes(status))
        throw new Invalid({ status: ["Status must be Active, Suspended, Canceled or Pending."] });
      return paged(status ? tenants.filter((t) => t.status === status) : tenants, url);
    }),
  ),
  http.get(
    `${G}/tenants-billing/tenants/:tenantId`,
    route(({ params }) => {
      const t = tenantOr404(params.tenantId!);
      return t ? ok(t) : problem(404, "TENANT_NOT_FOUND", "Tenant not found.");
    }),
  ),
  http.get(
    `${G}/tenants-billing/tenants/:tenantId/quota`,
    route(({ params }) => {
      const q = quotas.get(params.tenantId!);
      return q ? ok(q) : problem(404, "TENANT_NOT_FOUND", "Tenant not found.");
    }),
  ),
  http.get(
    `${G}/tenants-billing/plans`,
    route(({ url }) =>
      paged(
        [...plans].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
        url,
      ),
    ),
  ),
];

// ---------------------------------------------------------------- ingestion

const ingestion = [
  http.get(
    `${G}/ingestion/detected-events`,
    route(({ url }) => paged(detectedEvents, url)),
  ),
  http.get(
    `${G}/ingestion/detected-events/statistics`,
    route(({ url }) => {
      const from = dateParam(url, "initialDate");
      const to = dateParam(url, "endDate");
      if (from !== undefined && to !== undefined && from > to)
        throw new Invalid({ initialDate: ["The initialDate must be less than or equal to endDate."] });
      const items =
        scenario() === "empty"
          ? []
          : detectedEvents.filter((e) => {
              const t = Date.parse(e.collectedAt);
              return (from === undefined || t >= from) && (to === undefined || t <= to);
            });
      const totalByType: Record<string, number> = {};
      for (const e of items) totalByType[e.eventType] = (totalByType[e.eventType] ?? 0) + 1;
      const intensities = items.map((e) => e.intensity);
      return ok({
        totalEvents: items.length,
        totalByType,
        minIntensity: intensities.length ? Math.min(...intensities) : 0,
        maxIntensity: intensities.length ? Math.max(...intensities) : 0,
        averageIntensity: intensities.length
          ? intensities.reduce((a, b) => a + b, 0) / intensities.length
          : 0,
      });
    }),
  ),
];

// ---------------------------------------------------------------- alert-orchestrator e channels

const alerts = [
  http.get(
    `${G}/alert-orchestrator/alert-windows`,
    route(({ url }) => {
      const region = url.searchParams.get("region");
      const status = url.searchParams.get("status");
      if (!region && !status)
        throw new Invalid({
          region: ["Either region or status is required."],
          status: ["Either region or status is required."],
        });
      if (status && !["Open", "Triggered", "Closed", "Expired"].includes(status))
        throw new Invalid({ status: ["Status must be Open, Triggered, Closed or Expired."] });
      return paged(
        alertWindows.filter((w) => (!region || w.region === region) && (!status || w.status === status)),
        url,
      );
    }),
  ),
  http.get(
    `${G}/alert-orchestrator/alert-windows/:id`,
    route(({ params }) => {
      const w = alertWindows.find((x) => x.id === params.id);
      return w ? ok(w) : problem(404, "ALERT_WINDOW_NOT_FOUND", "Alert window not found.");
    }),
  ),
  http.get(
    `${G}/channels/notifications/:eventId/attempts`,
    route(({ url, params }) => paged(deliveryAttempts.get(params.eventId!) ?? [], url)),
  ),
];

// ---------------------------------------------------------------- reporting

function tenantAlerts(tenantId: string) {
  return alertWindows.filter((w) => w.tenantId === tenantId);
}
function tenantAttempts(tenantId: string) {
  return [...deliveryAttempts.values()].flat().filter((a) => a.tenantId === tenantId);
}
const countBy = <T>(xs: T[], key: (x: T) => string) => {
  const m = new Map<string, number>();
  for (const x of xs) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
  return [...m.entries()].map(([k, count]) => ({ key: k, count }));
};
const severityOf = (score: number | null | undefined) =>
  (score ?? 0) >= 0.9 ? "Extreme" : (score ?? 0) >= 0.8 ? "High" : (score ?? 0) >= 0.6 ? "Moderate" : "Low";

function analytics(tenantId: string, url: URL) {
  const start = dateParam(url, "StartDate");
  const end = dateParam(url, "EndDate");
  if (start !== undefined && end !== undefined && start > end)
    throw new Invalid({ StartDate: ["The StartDate must be less than or equal to EndDate."] });
  const inRange = (iso: string | null | undefined) => {
    if (!iso) return false;
    const t = Date.parse(iso);
    return (start === undefined || t >= start) && (end === undefined || t <= end);
  };
  const region = param(url, "Region");
  const severity = param(url, "Severity");
  const channel = param(url, "Channel");
  const eventType = param(url, "EventType");
  const tenantRegion = tenantOr404(tenantId)?.region;
  const empty = scenario() === "empty";
  const events = empty
    ? []
    : detectedEvents.filter(
        (e) =>
          e.tenantId === tenantId &&
          inRange(e.collectedAt) &&
          (!region || region === tenantRegion) &&
          (!eventType || e.eventType === eventType),
      );
  const wins = empty
    ? []
    : tenantAlerts(tenantId).filter(
        (w) =>
          inRange(w.openedAt) &&
          (!region || w.region === region) &&
          (!severity || severityOf(w.finalRiskScore) === severity),
      );
  const attempts = empty
    ? []
    : tenantAttempts(tenantId).filter((a) => inRange(a.timestamp) && (!channel || a.channel === channel));
  const ok_ = attempts.filter((a) => a.status === "Sent").length;
  const failed = attempts.filter((a) => a.status === "Failed").length;
  const scores = wins.map((w) => w.finalRiskScore).filter((s): s is number => s != null);
  return {
    tenantId,
    processedEvents: events.length,
    alertCount: wins.length,
    successfulDeliveries: ok_,
    failedDeliveries: failed,
    averageRiskScore: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0,
    maxRiskScore: scores.length ? Math.max(...scores) : 0,
    deliveryRate: attempts.length ? ok_ / attempts.length : 0,
    failureRate: attempts.length ? failed / attempts.length : 0,
    regions: countBy(wins, (w) => w.region),
    channels: countBy(attempts, (a) => a.channel),
    severities: countBy(wins, (w) => severityOf(w.finalRiskScore)),
    timeSeries: countBy(events, (e) => e.collectedAt.slice(0, 10)).sort((a, b) => a.key.localeCompare(b.key)),
  };
}

function toCsv(report: ReturnType<typeof analytics>) {
  const rows = [["metric", "key", "count"]];
  for (const k of ["processedEvents", "alertCount", "successfulDeliveries", "failedDeliveries"] as const)
    rows.push([k, "", String(report[k])]);
  for (const k of ["regions", "channels", "severities", "timeSeries"] as const)
    for (const m of report[k]) rows.push([k, m.key, String(m.count)]);
  return rows.map((r) => r.join(",")).join("\n") + "\n";
}

const reporting = [
  http.get(
    `${G}/reporting/tenants/:tenantId/summary`,
    route(({ params }) => {
      if (!tenantOr404(params.tenantId!)) return problem(404, "TENANT_NOT_FOUND", "Tenant not found.");
      const a = analytics(params.tenantId!, new URL("http://x/"));
      return ok({
        tenantId: params.tenantId,
        processedEvents: a.processedEvents,
        totalAlerts: a.alertCount,
        successfulDeliveries: a.successfulDeliveries,
        averageRiskScore: a.averageRiskScore,
      });
    }),
  ),
  http.get(
    `${G}/reporting/tenants/:tenantId/analytics`,
    route(({ params, url }) =>
      tenantOr404(params.tenantId!)
        ? ok(analytics(params.tenantId!, url))
        : problem(404, "TENANT_NOT_FOUND", "Tenant not found."),
    ),
  ),
  http.get(
    `${G}/reporting/tenants/:tenantId/exports`,
    route(({ params, url }) => {
      if (!tenantOr404(params.tenantId!)) return problem(404, "TENANT_NOT_FOUND", "Tenant not found.");
      const report = analytics(params.tenantId!, url);
      const format = url.searchParams.get("format") ?? "csv";
      if (format !== "csv" && format !== "json")
        throw new Invalid({ format: ["The format must be csv or json."] });
      const body = format === "json" ? JSON.stringify(report, null, 2) : toCsv(report);
      return new HttpResponse(body, {
        headers: {
          "Content-Type": format === "json" ? "application/json" : "text/csv",
          "Content-Disposition": `attachment; filename="reporting-${params.tenantId}.${format}"`,
        },
      });
    }),
  ),
  http.get(
    `${G}/reporting/tenants/:tenantId/processing-status`,
    route(({ params }) => {
      const t = tenantOr404(params.tenantId!);
      if (!t) return problem(404, "TENANT_NOT_FOUND", "Tenant not found.");
      const processed = detectedEvents.filter((e) => e.tenantId === t.id).length;
      return ok({
        status: t.status === "Suspended" ? "Degraded" : "Healthy",
        timestamp: new Date().toISOString(),
        processedEvents: processed,
        rejectedEvents: quotas.get(t.id)?.events.status === "HardLimit" ? 37 : 0,
      });
    }),
  ),
];

// ---------------------------------------------------------------- audit-compliance

let auditWindow: number[] = [];
function auditContext(request: Request) {
  const raw = request.headers.get("X-Tenant-Id");
  if (!raw) return { error: problem(400, "TENANT_CONTEXT_REQUIRED", "The X-Tenant-Id header is required.") };
  if (raw !== "platform" && !isUuid(raw))
    return {
      error: problem(400, "INVALID_TENANT_CONTEXT", "X-Tenant-Id must be a tenant id or 'platform'."),
    };
  // 120 consultas por minuto.
  const now = Date.now();
  auditWindow = auditWindow.filter((t) => now - t < 60_000);
  if (auditWindow.length >= 120)
    return {
      error: problem(429, "RATE_LIMITED", "Audit query limit reached.", undefined, { "Retry-After": "5" }),
    };
  auditWindow.push(now);
  return { scope: raw === "platform" ? null : raw };
}

const audit = [
  http.get(
    `${G}/audit-compliance/records`,
    route(({ request, url }) => {
      const ctx = auditContext(request);
      if (ctx.error) return ctx.error;
      const from = dateParam(url, "from");
      const to = dateParam(url, "to");
      const errors: Record<string, string[]> = {};
      if (from === undefined) errors.from = ["The from field is required."];
      if (to === undefined) errors.to = ["The to field is required."];
      if (from !== undefined && to !== undefined) {
        if (from >= to) errors.to = ["The to must be greater than from."];
        else if (to - from > 90 * 86_400_000) errors.to = ["The period must be at most 90 days."];
      }
      if (Object.keys(errors).length) throw new Invalid(errors);
      const f = (k: string) => url.searchParams.get(k) || undefined;
      const sortBy = f("sortBy") === "recordedAt" ? "recordedAt" : "occurredAt";
      const dir = f("sortDirection") === "asc" ? 1 : -1;
      const items = auditRecords
        .filter((r) => r.tenantId === ctx.scope)
        .filter((r) => {
          const t = Date.parse(r.occurredAt!);
          return t >= from! && t < to!;
        })
        .filter((r) => !f("eventType") || r.eventType === f("eventType"))
        .filter((r) => !f("actorId") || r.actor?.id === f("actorId"))
        .filter((r) => !f("sourceService") || r.sourceService === f("sourceService"))
        .filter((r) => !f("resourceType") || r.resource?.type === f("resourceType"))
        .filter((r) => !f("resourceId") || r.resource?.id === f("resourceId"))
        .filter((r) => !f("correlationId") || r.correlationId === f("correlationId"))
        .sort((a, b) => dir * a[sortBy]!.localeCompare(b[sortBy]!));
      return paged(items, url);
    }),
  ),
  http.get(
    `${G}/audit-compliance/records/:id`,
    route(({ request, params }) => {
      const ctx = auditContext(request);
      if (ctx.error) return ctx.error;
      const r = auditRecords.find((x) => x.id === params.id && x.tenantId === ctx.scope);
      const d = r?.id ? auditDetails.get(r.id) : undefined;
      if (!r || !d) return problem(404, "AUDIT_RECORD_NOT_FOUND", "Audit record not found.");
      // Platform.Read: estados ocultos (exigem Audit.Sensitive).
      return ok({
        record: r,
        metadata: d.metadata,
        beforeState: null,
        afterState: null,
        statesRedacted: true,
        integrityHash: d.integrityHash,
        integrityVerified: d.integrityVerified,
        schemaVersion: 1,
      });
    }),
  ),
  // Exportações exigem Audit.Export: o portal recebe 403.
  http.all(
    `${G}/audit-compliance/exports*`,
    route(() => problem(403, "FORBIDDEN", "Audit.Export is required.")),
  ),
];

// ---------------------------------------------------------------- geospatial

const R = 6_371_000;
function distanceMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function inPolygon(
  p: { latitude: number; longitude: number },
  poly: { latitude: number; longitude: number }[],
) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (
      a.latitude > p.latitude !== b.latitude > p.latitude &&
      p.longitude <
        ((b.longitude - a.longitude) * (p.latitude - a.latitude)) / (b.latitude - a.latitude) + a.longitude
    )
      inside = !inside;
  }
  return inside;
}
type Pt = { latitude?: number; longitude?: number };
function validPoint(p: Pt | undefined, field: string, errors: Record<string, string[]>) {
  if (!p || typeof p.latitude !== "number" || p.latitude < -90 || p.latitude > 90)
    errors[`${field}.latitude`] = ["Latitude must be between -90 and 90."];
  if (!p || typeof p.longitude !== "number" || p.longitude < -180 || p.longitude > 180)
    errors[`${field}.longitude`] = ["Longitude must be between -180 and 180."];
}
const byTenant = (tenantId: string | null | undefined) => (e: (typeof geospatialEvents)[number]) =>
  !tenantId || e.tenantId === tenantId;

const geospatial = [
  http.post(
    `${G}/geospatial/events/search-by-radius`,
    route(async ({ request, url }) => {
      const body = (await request.json()) as { center?: Pt; radiusMeters?: number; tenantId?: string | null };
      const errors: Record<string, string[]> = {};
      validPoint(body.center, "center", errors);
      if (!(typeof body.radiusMeters === "number" && body.radiusMeters > 0))
        errors.radiusMeters = ["The radiusMeters must be greater than 0."];
      if (Object.keys(errors).length) throw new Invalid(errors);
      const c = body.center as { latitude: number; longitude: number };
      return paged(
        geospatialEvents
          .filter(byTenant(body.tenantId))
          .filter(
            (e) =>
              e.mainPoint &&
              distanceMeters(c, e.mainPoint as { latitude: number; longitude: number }) <= body.radiusMeters!,
          ),
        url,
      );
    }),
  ),
  http.post(
    `${G}/geospatial/events/search-by-polygon`,
    route(async ({ request, url }) => {
      const body = (await request.json()) as { polygon?: Pt[]; tenantId?: string | null };
      const errors: Record<string, string[]> = {};
      if (!Array.isArray(body.polygon) || body.polygon.length < 3)
        errors.polygon = ["The polygon must have at least 3 points."];
      else body.polygon.forEach((p, i) => validPoint(p, `polygon[${i}]`, errors));
      if (Object.keys(errors).length) throw new Invalid(errors);
      const poly = body.polygon as { latitude: number; longitude: number }[];
      return paged(
        geospatialEvents
          .filter(byTenant(body.tenantId))
          .filter(
            (e) => e.mainPoint && inPolygon(e.mainPoint as { latitude: number; longitude: number }, poly),
          ),
        url,
      );
    }),
  ),
  // As operações gravam um registro a cada chamada: o portal recebe 403.
  http.post(
    `${G}/geospatial/operations/*`,
    route(() => problem(403, "FORBIDDEN", "Platform.Read cannot run geospatial operations.")),
  ),
];

// ---------------------------------------------------------------- risk-catalog

function catalogVersion(url: URL) {
  const raw = url.searchParams.get("version");
  if (raw === null) return LATEST_CATALOG_VERSION;
  const v = Number(raw);
  if (!Number.isInteger(v) || v < 1)
    throw new Invalid({ version: ["The version must be a positive integer."] });
  return v;
}
const publicEventType = ({ id, code, name }: (typeof eventTypes)[number]) => ({ id, code, name });

const riskCatalog = [
  http.get(
    `${G}/risk-catalog/event-types`,
    route(({ url }) => {
      const active = url.searchParams.get("isActive");
      return paged(
        eventTypes.filter((t) => active === null || String(t.isActive) === active).map(publicEventType),
        url,
      );
    }),
  ),
  http.get(
    `${G}/risk-catalog/event-types/:code`,
    route(({ params }) => {
      const t = eventTypes.find((x) => x.code === params.code);
      return t ? ok(publicEventType(t)) : problem(404, "EVENT_TYPE_NOT_FOUND", "Event type not found.");
    }),
  ),
  http.get(
    `${G}/risk-catalog/event-types/:code/severity-criteria`,
    route(({ params, url }) => {
      const v = catalogVersion(url);
      return paged(
        severityCriteria.filter((c) => c.eventTypeCode === params.code && c.version === v),
        url,
      );
    }),
  ),
  http.get(
    `${G}/risk-catalog/severity-criteria`,
    route(({ url }) => {
      const v = catalogVersion(url);
      return paged(
        severityCriteria.filter((c) => c.version === v),
        url,
      );
    }),
  ),
  http.get(
    `${G}/risk-catalog/risk-matrix-entries`,
    route(({ url }) => {
      const v = catalogVersion(url);
      return paged(
        riskMatrix.filter((m) => m.version === v),
        url,
      );
    }),
  ),
  http.get(
    `${G}/risk-catalog/risk-matrices`,
    route(({ url }) => {
      const v = catalogVersion(url);
      const e = riskMatrix.find(
        (m) =>
          m.version === v &&
          m.eventTypeCode === url.searchParams.get("eventTypeCode") &&
          m.severityLevel === url.searchParams.get("severityLevel"),
      );
      return e ? ok(e) : problem(404, "RISK_MATRIX_NOT_FOUND", "Risk matrix entry not found.");
    }),
  ),
  http.get(
    `${G}/risk-catalog/idf-curves`,
    route(({ url }) => {
      const years = Number(url.searchParams.get("returnPeriodYears"));
      const c = idfCurves.find(
        (x) => x.eventTypeCode === url.searchParams.get("eventTypeCode") && x.returnPeriodYears === years,
      );
      if (!c)
        return problem(404, "IDF_CURVE_NOT_FOUND", "No IDF curve for this event type and return period.");
      return ok({
        durationMinutes: c.durationMinutes,
        intensity: c.intensity,
        returnPeriodYears: c.returnPeriodYears,
        version: c.version,
      });
    }),
  ),
  http.get(
    `${G}/risk-catalog/regional-risk-parameters`,
    route(({ url }) => paged(regions, url)),
  ),
  http.get(
    `${G}/risk-catalog/regional-risk-parameters/:regionId`,
    route(({ params }) => {
      const r = regions.find((x) => x.regionId === params.regionId);
      return r ? ok(r) : problem(404, "REGION_NOT_FOUND", "Region not found.");
    }),
  ),
];

// ---------------------------------------------------------------- risk-evaluation

const riskEvaluation = [
  http.get(
    `${G}/risk-evaluation/evaluations`,
    route(({ url }) => {
      const lat = url.searchParams.get("latitude");
      const lon = url.searchParams.get("longitude");
      const errors: Record<string, string[]> = {};
      if (lat === null || !Number.isInteger(Number(lat)) || Math.abs(Number(lat)) > 90)
        errors.latitude = ["The latitude must be an integer between -90 and 90."];
      if (lon === null || !Number.isInteger(Number(lon)) || Math.abs(Number(lon)) > 180)
        errors.longitude = ["The longitude must be an integer between -180 and 180."];
      if (Object.keys(errors).length) throw new Invalid(errors);
      return paged(
        evaluations
          .filter((e) => e.latitude === Number(lat) && e.longitude === Number(lon))
          .sort((a, b) => b.timestamp!.localeCompare(a.timestamp!)),
        url,
      );
    }),
  ),
  http.get(
    `${G}/risk-evaluation/evaluations/:id`,
    route(({ params }) => {
      const e = evaluations.find((x) => x.id === params.id);
      return e ? ok(e) : problem(404, "RISK_EVALUATION_NOT_FOUND", "Risk evaluation not found.");
    }),
  ),
];

// Qualquer escrita é 403 para Platform.Read, como no backend.
const writes = [
  http.all(
    `${G}/*`,
    route(({ request }) =>
      request.method === "GET"
        ? problem(404, "NOT_FOUND", "Route not found.")
        : problem(403, "FORBIDDEN", "Platform.Read cannot change state."),
    ),
  ),
];

export const apiHandlers = [
  ...tenantsBilling,
  ...ingestion,
  ...alerts,
  ...reporting,
  ...audit,
  ...geospatial,
  ...riskCatalog,
  ...riskEvaluation,
  ...writes,
];
