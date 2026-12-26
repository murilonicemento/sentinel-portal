/**
 * Dados falsos do modo `pnpm dev:mock`: determinísticos (semente fixa) e com horários relativos a agora,
 * para os blocos de "últimas 24 h" e "agora" terem conteúdo. Os formatos seguem os DTOs dos contratos.
 */
import type { AlertWindow } from "@/api/alerts";
import type { AuditRecordSummary } from "@/api/audit";
import type { DeliveryAttempt } from "@/api/channels";
import type { GeospatialEvent } from "@/api/geospatial";
import type { DetectedEvent } from "@/api/ingestion";
import type { EventType, IdfCurve, Region, RiskMatrixEntry, SeverityCriterion } from "@/api/riskCatalog";
import type { RiskEvaluation } from "@/api/riskEvaluation";
import type { Plan, Tenant, TenantQuota } from "@/api/tenantsBilling";
import { AUDIT_EVENT_TYPES } from "@/api/audit";
import { alertNotificationEventId, escalationNumber } from "@/lib/notifications";

/** PRNG mulberry32: os mesmos dados a cada recarga. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261226);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
const between = (min: number, max: number) => min + rand() * (max - min);
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/** UUID v4 determinístico. */
function uuid(): string {
  const h = Array.from({ length: 32 }, () => Math.floor(rand() * 16).toString(16)).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${"89ab"[Math.floor(rand() * 4)]}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const NOW = Date.now();
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();
const iso = (ms: number) => new Date(ms).toISOString();

// ---------------------------------------------------------------- planos e tenants

export const plans: Plan[] = [
  {
    id: uuid(),
    name: "Básico",
    maxEventsPerMonth: 5_000,
    maxAlertsPerMonth: 50,
    maxApiRequestsPerMonth: 20_000,
    maxChannelsPerMonth: 200,
    softLimitPercentage: 80,
    hardLimitPercentage: 100,
    isActive: true,
  },
  {
    id: uuid(),
    name: "Municipal",
    maxEventsPerMonth: 10_000,
    maxAlertsPerMonth: 100,
    maxApiRequestsPerMonth: 50_000,
    maxChannelsPerMonth: 500,
    softLimitPercentage: 80,
    hardLimitPercentage: 100,
    isActive: true,
  },
  {
    id: uuid(),
    name: "Estadual",
    maxEventsPerMonth: 100_000,
    maxAlertsPerMonth: 1_000,
    maxApiRequestsPerMonth: 500_000,
    maxChannelsPerMonth: 5_000,
    softLimitPercentage: 85,
    hardLimitPercentage: 100,
    isActive: true,
  },
  {
    id: uuid(),
    name: "Piloto 2025",
    maxEventsPerMonth: 1_000,
    maxAlertsPerMonth: 10,
    maxApiRequestsPerMonth: 5_000,
    maxChannelsPerMonth: 50,
    softLimitPercentage: 70,
    hardLimitPercentage: 90,
    isActive: false,
  },
];

const TENANT_SEED: [string, string, string, number, string][] = [
  // nome, status, região, plano, fuso
  ["Defesa Civil de Petrópolis", "Active", "RJ-PETROPOLIS", 1, "America/Sao_Paulo"],
  ["Defesa Civil de Blumenau", "Active", "SC-BLUMENAU", 1, "America/Sao_Paulo"],
  ["Defesa Civil do Estado de São Paulo", "Active", "SP-CAPITAL", 2, "America/Sao_Paulo"],
  ["Prefeitura de Manaus", "Active", "AM-MANAUS", 1, "America/Manaus"],
  ["Prefeitura de Recife", "Active", "PE-RECIFE", 0, "America/Recife"],
  ["Defesa Civil de Porto Alegre", "Suspended", "RS-PORTO-ALEGRE", 1, "America/Sao_Paulo"],
  ["Consórcio Vale do Itajaí", "Pending", "SC-BLUMENAU", 0, "America/Sao_Paulo"],
  ["Prefeitura de Angra dos Reis", "Canceled", "RJ-PETROPOLIS", 3, "America/Sao_Paulo"],
];

export const tenants: Tenant[] = TENANT_SEED.map(([name, status, region, plan, timeZone], i) => ({
  id: uuid(),
  name,
  planId: plans[plan]!.id,
  status,
  region,
  timeZone,
  createdAt: minutesAgo(60 * 24 * (300 - i * 25)),
  updatedAt: minutesAgo(60 * 24 * (10 + i)),
}));
tenants.sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id));

const period = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
})
  .format(NOW)
  .slice(0, 7);

function quotaOf(used: number, limit: number, plan: Plan) {
  const percentage = round((used / limit) * 100, 1);
  const status =
    percentage >= plan.hardLimitPercentage
      ? "HardLimit"
      : percentage >= plan.softLimitPercentage
        ? "SoftLimit"
        : "WithinLimit";
  return { used, limit, percentage, status };
}

/** Usos escolhidos para ter tenants em aviso e em bloqueio. */
const USAGE: Record<string, [number, number, number, number]> = {
  "Defesa Civil de Petrópolis": [0.82, 0.12, 0.02, 0.08],
  "Defesa Civil de Blumenau": [1.0, 0.64, 0.4, 0.86],
  "Prefeitura de Recife": [0.45, 0.91, 0.3, 0.2],
};

export const quotas = new Map<string, TenantQuota>(
  tenants.map((t) => {
    const plan = plans.find((p) => p.id === t.planId)!;
    const [e, a, r, c] = USAGE[t.name] ?? [
      round(between(0.05, 0.6)),
      round(between(0.01, 0.5)),
      round(between(0.01, 0.3)),
      round(between(0.01, 0.5)),
    ];
    const events = quotaOf(Math.round(plan.maxEventsPerMonth * e), plan.maxEventsPerMonth, plan);
    const alerts = quotaOf(Math.round(plan.maxAlertsPerMonth * a), plan.maxAlertsPerMonth, plan);
    const apiRequests = quotaOf(
      Math.round(plan.maxApiRequestsPerMonth * r),
      plan.maxApiRequestsPerMonth,
      plan,
    );
    const channels = quotaOf(Math.round(plan.maxChannelsPerMonth * c), plan.maxChannelsPerMonth, plan);
    const all = [events, alerts, apiRequests, channels];
    const status = all.some((q) => q.status === "HardLimit")
      ? "HardLimit"
      : all.some((q) => q.status === "SoftLimit")
        ? "SoftLimit"
        : "WithinLimit";
    return [t.id, { tenantId: t.id, period, status, events, alerts, apiRequests, channels }];
  }),
);

// ---------------------------------------------------------------- catálogo de risco

const box = (lat: number, lon: number, dLat: number, dLon: number) => ({
  coordinates: [
    { latitude: round(lat + dLat, 4), longitude: round(lon - dLon, 4) },
    { latitude: round(lat + dLat, 4), longitude: round(lon + dLon, 4) },
    { latitude: round(lat - dLat, 4), longitude: round(lon + dLon * 1.2, 4) },
    { latitude: round(lat - dLat * 1.1, 4), longitude: round(lon - dLon * 0.8, 4) },
  ],
});

export const regions: Region[] = [
  {
    regionId: uuid(),
    regionCode: "RJ-PETROPOLIS",
    adjustmentFactor: 1.3,
    description: "Região serrana de Petrópolis",
    centerLatitude: -22.505,
    centerLongitude: -43.178,
    regionBounds: box(-22.505, -43.178, 0.12, 0.15),
    coverageRadiusKm: 18,
  },
  {
    regionId: uuid(),
    regionCode: "SC-BLUMENAU",
    adjustmentFactor: 1.25,
    description: "Vale do Itajaí, Blumenau",
    centerLatitude: -26.919,
    centerLongitude: -49.066,
    regionBounds: box(-26.919, -49.066, 0.14, 0.17),
    coverageRadiusKm: 20,
  },
  {
    regionId: uuid(),
    regionCode: "SP-CAPITAL",
    adjustmentFactor: 1.0,
    description: "Capital e região metropolitana",
    centerLatitude: -23.55,
    centerLongitude: -46.633,
    regionBounds: box(-23.55, -46.633, 0.25, 0.3),
    coverageRadiusKm: 35,
  },
  {
    regionId: uuid(),
    regionCode: "AM-MANAUS",
    adjustmentFactor: 0.9,
    description: "Manaus e entorno",
    centerLatitude: -3.119,
    centerLongitude: -60.021,
    regionBounds: { coordinates: [] },
    coverageRadiusKm: 30,
  },
  {
    regionId: uuid(),
    regionCode: "PE-RECIFE",
    adjustmentFactor: 1.1,
    description: "Recife e região metropolitana",
    centerLatitude: -8.047,
    centerLongitude: -34.877,
    regionBounds: box(-8.047, -34.877, 0.15, 0.12),
    coverageRadiusKm: 22,
  },
  {
    regionId: uuid(),
    regionCode: "RS-PORTO-ALEGRE",
    adjustmentFactor: 1.2,
    description: "Porto Alegre e Guaíba",
    centerLatitude: -30.034,
    centerLongitude: -51.217,
    regionBounds: box(-30.034, -51.217, 0.18, 0.2),
    coverageRadiusKm: 28,
  },
];

export const eventTypes: (EventType & { isActive: boolean; unit: string; ranges: [number, number][] })[] = [
  {
    id: uuid(),
    code: "FLOOD",
    name: "Inundação",
    isActive: true,
    unit: "mm/h",
    ranges: [
      [0, 20],
      [20, 50],
      [50, 100],
      [100, 500],
    ],
  },
  {
    id: uuid(),
    code: "LANDSLIDE",
    name: "Deslizamento",
    isActive: true,
    unit: "mm/72h",
    ranges: [
      [0, 80],
      [80, 150],
      [150, 250],
      [250, 800],
    ],
  },
  {
    id: uuid(),
    code: "EARTHQUAKE",
    name: "Terremoto",
    isActive: true,
    unit: "Mw",
    ranges: [
      [0, 3],
      [3, 4.5],
      [4.5, 6],
      [6, 10],
    ],
  },
  {
    id: uuid(),
    code: "WILDFIRE",
    name: "Incêndio florestal",
    isActive: true,
    unit: "FRP MW",
    ranges: [
      [0, 50],
      [50, 200],
      [200, 600],
      [600, 3000],
    ],
  },
  {
    id: uuid(),
    code: "RAINFALL",
    name: "Chuva intensa",
    isActive: true,
    unit: "mm/h",
    ranges: [
      [0, 10],
      [10, 30],
      [30, 60],
      [60, 200],
    ],
  },
  {
    id: uuid(),
    code: "DROUGHT",
    name: "Estiagem",
    isActive: false,
    unit: "dias",
    ranges: [
      [0, 15],
      [15, 30],
      [30, 60],
      [60, 365],
    ],
  },
];

const SEVERITIES = ["Low", "Moderate", "High", "Extreme"] as const;
const RISK = ["Low", "Medium", "High", "Critical"] as const;
export const CATALOG_VERSIONS = [1, 2] as const;
export const LATEST_CATALOG_VERSION = 2;

export const severityCriteria: SeverityCriterion[] = CATALOG_VERSIONS.flatMap((version) =>
  eventTypes.flatMap((t) =>
    SEVERITIES.map((severityLevel, i) => ({
      eventTypeCode: t.code!,
      severityLevel,
      minValue: round(t.ranges[i]![0] * (version === 1 ? 1.1 : 1)),
      maxValue: round(t.ranges[i]![1] * (version === 1 ? 1.1 : 1)),
      unit: t.unit,
      version,
    })),
  ),
);

export const riskMatrix: RiskMatrixEntry[] = CATALOG_VERSIONS.flatMap((version) =>
  eventTypes
    .filter((t) => t.isActive)
    .flatMap((t, ti) =>
      SEVERITIES.map((severityLevel, si) => ({
        eventTypeCode: t.code!,
        severityLevel,
        // A v2 sobe um nível para deslizamento e inundação nas severidades altas.
        riskLevel: RISK[Math.min(3, si + (version === 2 && ti < 2 && si >= 2 ? 1 : 0))]!,
        version,
      })),
    ),
);

export const idfCurves: (IdfCurve & { eventTypeCode: string })[] = ["FLOOD", "RAINFALL", "LANDSLIDE"].flatMap(
  (code) =>
    [2, 5, 10, 25, 50, 100].map((returnPeriodYears) => ({
      eventTypeCode: code,
      durationMinutes: code === "LANDSLIDE" ? 1440 : 60,
      intensity: round((code === "RAINFALL" ? 28 : 35) * Math.log(returnPeriodYears + 1.5), 1),
      returnPeriodYears,
      version: LATEST_CATALOG_VERSION,
    })),
);

// ---------------------------------------------------------------- ingestão

const EVENT_KINDS = [
  { domain: "Climatic", eventType: "Rainfall", min: 2, max: 90 },
  { domain: "Climatic", eventType: "Flood", min: 0.5, max: 4 },
  { domain: "Disaster", eventType: "Landslide", min: 1, max: 8 },
  { domain: "Disaster", eventType: "Earthquake", min: 1.5, max: 5.9 },
  { domain: "Disaster", eventType: "Wildfire", min: 20, max: 900 },
] as const;

const activeTenants = tenants.filter((t) => t.status === "Active" || t.status === "Suspended");

const EVENT_COUNT = 480;
export const detectedEvents: DetectedEvent[] = Array.from({ length: EVENT_COUNT }, (_, i) => {
  const tenant = pick(activeTenants);
  const region = regions.find((r) => r.regionCode === tenant.region)!;
  const kind = pick(EVENT_KINDS);
  return {
    eventId: uuid(),
    collectionId: uuid(),
    tenantId: tenant.id,
    domain: kind.domain,
    eventType: kind.eventType,
    intensity: round(between(kind.min, kind.max)),
    latitude: round(region.centerLatitude! + between(-0.12, 0.12), 4),
    longitude: round(region.centerLongitude! + between(-0.14, 0.14), 4),
    // 30 dias, mais denso nas últimas horas (uns 60 eventos nas últimas 24 h).
    collectedAt: minutesAgo(Math.round((i / (EVENT_COUNT - 1)) ** 1.7 * 30 * 1440 + rand() * 30)),
  };
}).sort((a, b) => b.collectedAt.localeCompare(a.collectedAt) || b.eventId.localeCompare(a.eventId));

/** Registros do geospatial: os eventos do pipeline e algumas operações HTTP sem tenant. */
export const geospatialEvents: GeospatialEvent[] = [
  ...detectedEvents.map((e) => ({
    collectionId: e.collectionId,
    tenantId: e.tenantId,
    operationType: "sensor-event-detected",
    payload: { eventType: e.eventType, intensity: e.intensity, source: "polling" },
    result: { detected: true, riskType: e.eventType },
    timestamp: e.collectedAt,
    mainPoint: { latitude: e.latitude, longitude: e.longitude },
  })),
  ...Array.from({ length: 25 }, (_, i) => {
    const region = pick(regions);
    const op = pick(["contains-point", "intersects", "distance", "within-radius"] as const);
    return {
      collectionId: uuid(),
      tenantId: null,
      operationType: op,
      payload: { requestedBy: "risk-evaluation", region: region.regionCode },
      result:
        op === "distance"
          ? { distanceMeters: round(between(100, 20000), 1) }
          : { [op === "intersects" ? "intersects" : "contains"]: rand() > 0.4 },
      timestamp: minutesAgo(i * 47 + 3),
      mainPoint: {
        latitude: round(region.centerLatitude! + between(-0.1, 0.1), 4),
        longitude: round(region.centerLongitude! + between(-0.1, 0.1), 4),
      },
    };
  }),
].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

// ---------------------------------------------------------------- alertas e entregas

const RISK_TYPES = ["Flood", "Landslide", "Earthquake", "Wildfire"] as const;
const SOURCES = ["Sensor", "Satellite", "MachineLearning", "ExternalApi"] as const;

export const alertWindows: AlertWindow[] = Array.from({ length: 80 }, (_, i) => {
  const platformWide = i % 9 === 4;
  const tenant = pick(activeTenants);
  const region = platformWide ? pick(regions).regionCode! : tenant.region;
  const openedMs = NOW - (i < 8 ? i * 25 + 5 : i * 530 + rand() * 240) * 60_000;
  const status =
    i < 6 ? "Triggered" : i < 11 ? "Open" : pick(["Closed", "Expired", "Closed", "Triggered"] as const);
  const triggered = status === "Triggered" || (status === "Closed" && rand() > 0.3);
  const level = triggered ? pick(["Level1", "Level1", "Level2", "Level3"] as const) : null;
  const riskType = pick(RISK_TYPES);
  const signalCount = triggered ? 2 + Math.floor(rand() * 4) : Math.floor(rand() * 2);
  const inRegion = detectedEvents.filter((e) => tenants.find((t) => t.id === e.tenantId)?.region === region);
  const nearby = inRegion.length ? inRegion : detectedEvents;
  const signals = Array.from({ length: signalCount }, (_, s) => ({
    source: pick(SOURCES),
    timestamp: iso(openedMs + (s + 1) * 4 * 60_000),
    eventId: pick(nearby).eventId,
    riskScore: round(between(0.45, 0.98)),
    riskType,
  }));
  const triggeredAt = triggered ? iso(openedMs + (signalCount + 1) * 4 * 60_000) : null;
  return {
    id: uuid(),
    region,
    riskType,
    tenantId: platformWide ? null : tenant.id,
    openedAt: iso(openedMs),
    expiresAt: iso(openedMs + 60 * 60_000 * (status === "Expired" ? 1 : 3)),
    status,
    threshold: 0.7,
    signalCount,
    triggeredAt,
    finalRiskScore: triggered ? round(Math.max(...signals.map((s) => s.riskScore), 0.71)) : null,
    signals,
    confirmedAt: status === "Closed" && triggered ? iso(openedMs + 50 * 60_000) : null,
    escalationLevel: level,
  } as AlertWindow;
}).sort((a, b) => b.openedAt.localeCompare(a.openedAt) || b.id.localeCompare(a.id));

const CHANNELS = [
  ["Sms", "Twilio"],
  ["Email", "SendGrid"],
  ["Push", "Firebase"],
  ["WhatsApp", "Meta"],
  ["Siren", "SirenGateway"],
  ["Mqtt", "Mosquitto"],
] as const;
const ERRORS = [
  "Provider timeout",
  "Invalid phone number",
  "Rate limited by provider",
  "Device token expired",
];

/** Tentativas por eventId de notificação (`alert:<id>:<nível>`). */
export const deliveryAttempts = new Map<string, DeliveryAttempt[]>();
for (const w of alertWindows) {
  for (let level = 1; level <= escalationNumber(w.escalationLevel); level++) {
    const eventId = alertNotificationEventId(w.id, level);
    const base = Date.parse(w.triggeredAt!) + (level - 1) * 15 * 60_000;
    const attempts: DeliveryAttempt[] = [];
    for (const [channel, provider] of CHANNELS.slice(0, 2 + level)) {
      const failed = rand() < 0.18;
      attempts.push({
        attemptId: uuid(),
        eventId,
        tenantId: w.tenantId ?? "",
        channel,
        provider,
        status: failed ? "Failed" : "Sent",
        attemptCount: 1,
        errorMessage: failed ? pick(ERRORS) : null,
        timestamp: iso(base + attempts.length * 5_000),
      });
      if (failed) {
        const ok = rand() > 0.4;
        attempts.push({
          attemptId: uuid(),
          eventId,
          tenantId: w.tenantId ?? "",
          channel,
          provider,
          status: ok ? "Sent" : "Retried",
          attemptCount: 2,
          errorMessage: ok ? null : pick(ERRORS),
          timestamp: iso(base + attempts.length * 5_000 + 30_000),
        });
      }
    }
    deliveryAttempts.set(
      eventId,
      attempts.sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
    );
  }
}

// ---------------------------------------------------------------- avaliações de risco

const LEVEL_OF = (score: number) =>
  score >= 0.85 ? "Critical" : score >= 0.65 ? "High" : score >= 0.4 ? "Medium" : "Low";

/** Avaliações das células de 1 grau das regiões (e da célula -22,-43 do exemplo do guia). */
export const evaluations: RiskEvaluation[] = regions.flatMap((r) => {
  const latitude = Math.trunc(r.centerLatitude!);
  const longitude = Math.trunc(r.centerLongitude!);
  return Array.from({ length: 18 }, (_, i) => {
    const score = round(Math.min(0.99, Math.max(0.05, 0.45 + Math.sin(i / 3) * 0.3 + between(-0.1, 0.1))));
    return {
      id: uuid(),
      latitude,
      longitude,
      score,
      level: LEVEL_OF(score),
      timestamp: minutesAgo(i * 80 + 7),
    };
  });
});

// ---------------------------------------------------------------- auditoria

const ACTIONS: Record<string, [string, string, string]> = {
  TenantCreated: ["tenant.create", "tenants-billing", "Tenant"],
  TenantUpdated: ["tenant.status.change", "tenants-billing", "Tenant"],
  PlanCreated: ["plan.create", "tenants-billing", "Plan"],
  PlanChanged: ["plan.change", "tenants-billing", "Plan"],
  AlertTriggered: ["alert.trigger", "alert-orchestrator", "AlertWindow"],
  AlertDispatched: ["alert.dispatch", "alert-orchestrator", "AlertWindow"],
  AlertConfirmed: ["alert.confirm", "alert-orchestrator", "AlertWindow"],
  NotificationSent: ["notification.sent", "channels", "Notification"],
  NotificationFailed: ["notification.failed", "channels", "Notification"],
  RiskUpdated: ["risk.update", "risk-evaluation", "RiskEvaluation"],
  RiskCatalogChanged: ["catalog.change", "risk-catalog", "EventType"],
  RiskCatalogPublished: ["catalog.publish", "risk-catalog", "CatalogPublication"],
  RiskModelUpdated: ["model.update", "risk-evaluation", "RiskModel"],
  DataSourceRegistered: ["datasource.register", "ingestion", "DataSource"],
  DeadLetterReprocessed: ["deadletter.reprocess", "channels", "DeadLetter"],
  AuditExportRequested: ["audit.export.request", "audit-compliance", "AuditExport"],
  AuditExportDownloaded: ["audit.export.download", "audit-compliance", "AuditExport"],
};
const PLATFORM_TYPES = new Set([
  "PlanCreated",
  "PlanChanged",
  "RiskCatalogChanged",
  "RiskCatalogPublished",
  "RiskModelUpdated",
]);
const actors = [uuid(), uuid(), uuid(), uuid()];

/** O que só o detalhe do registro mostra. */
export const auditDetails = new Map<
  string,
  { metadata: Record<string, unknown>; integrityHash: string; integrityVerified: boolean }
>();

export const auditRecords: AuditRecordSummary[] = Array.from({ length: 320 }, (_, i) => {
  const eventType = pick(AUDIT_EVENT_TYPES);
  const [action, sourceService, resourceType] = ACTIONS[eventType]!;
  const platform = PLATFORM_TYPES.has(eventType);
  const tenant = pick(tenants);
  const occurredMs = NOW - (i * 97 + rand() * 60) * 60_000; // ~21 dias
  const system =
    eventType.startsWith("Alert") || eventType.startsWith("Notification") || eventType === "RiskUpdated";
  const id = uuid();
  auditDetails.set(id, {
    metadata: {
      ip: "10.0.3." + Math.floor(rand() * 250),
      userAgent: "sentinel/1.0",
      ...(eventType === "TenantUpdated" ? { reason: "Inadimplência" } : {}),
    },
    integrityHash:
      "sha256:" + Array.from({ length: 64 }, () => Math.floor(rand() * 16).toString(16)).join(""),
    // Um registro adulterado, para ver o selo vermelho.
    integrityVerified: i !== 7,
  });
  return {
    id,
    tenantId: platform ? null : tenant.id,
    eventId: uuid(),
    eventType,
    eventVersion: 1,
    action,
    actor: system ? { type: "Service", id: sourceService } : { type: "User", id: pick(actors) },
    sourceService,
    occurredAt: iso(occurredMs),
    recordedAt: iso(occurredMs + 400 + rand() * 1500),
    correlationId: uuid(),
    causationId: rand() > 0.5 ? uuid() : null,
    resource: { type: resourceType, id: resourceType === "Tenant" ? tenant.id : uuid() },
  };
});
