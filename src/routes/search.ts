import { z } from "zod";
import { AUDIT_EVENT_TYPES } from "@/api/audit";
import { ALERT_STATUSES } from "@/api/alerts";
import { TENANT_STATUSES } from "@/api/tenantsBilling";

/** Valor inválido na URL vira `undefined` em vez de quebrar a tela; o padrão fica no componente. */
const opt = <T extends z.ZodType>(schema: T) => schema.optional().catch(undefined);

const text = opt(z.string().trim().min(1).max(200));
const iso = opt(z.string().datetime({ offset: true }));
const page = opt(z.coerce.number().int().min(1));
const pageSize = opt(z.coerce.number().int().min(1).max(50));

export const pagination = { page, pageSize };

export const DEFAULT_PAGE_SIZE = 10;

export const tenantsSearch = z.object({
  ...pagination,
  status: opt(z.enum(TENANT_STATUSES)),
  /** Busca por nome, região ou id, sobre a lista completa de tenants (já carregada em cache). */
  q: text,
});

export const tenantDetailSearch = z.object({
  tab: opt(z.enum(["summary", "quota", "reports", "audit"])),
  // relatórios
  start: iso,
  end: iso,
  region: text,
  severity: text,
  channel: text,
  eventType: text,
  // auditoria
  ...pagination,
  from: iso,
  to: iso,
  auditEventType: opt(z.enum(AUDIT_EVENT_TYPES)),
  sourceService: text,
  actorId: text,
  resourceType: text,
  resourceId: text,
  correlationId: text,
  sortBy: opt(z.enum(["occurredAt", "recordedAt"])),
  sortDirection: opt(z.enum(["asc", "desc"])),
  record: text,
});

export const plansSearch = z.object({ ...pagination });

export const eventsSearch = z.object({
  ...pagination,
  /** Filtros só sobre a página carregada (o backend não filtra). */
  type: text,
  domain: opt(z.enum(["Climatic", "Disaster"])),
  tenant: text,
  statsFrom: iso,
  statsTo: iso,
  event: text,
});

export const alertsSearch = z.object({
  ...pagination,
  status: opt(z.enum(ALERT_STATUSES).or(z.literal("all"))),
  region: text,
});

export const notificationsSearch = z.object({ ...pagination, q: text });

export const mapSearch = z.object({
  lat: opt(z.coerce.number().min(-90).max(90)),
  lon: opt(z.coerce.number().min(-180).max(180)),
  zoom: opt(z.coerce.number().min(0).max(22)),
  region: text,
});

export const riskCatalogSearch = z.object({
  ...pagination,
  tab: opt(z.enum(["event-types", "severity", "matrix", "idf", "regions"])),
  active: opt(z.enum(["true", "false"])),
  code: text,
  version: opt(z.coerce.number().int().min(1)),
  years: opt(z.coerce.number().int().min(1)),
});

export const riskEvaluationsSearch = z.object({
  ...pagination,
  lat: opt(z.coerce.number().int().min(-90).max(90)),
  lon: opt(z.coerce.number().int().min(-180).max(180)),
  id: text,
});

export const auditSearch = z.object({
  ...pagination,
  scope: text,
  from: iso,
  to: iso,
  eventType: opt(z.enum(AUDIT_EVENT_TYPES)),
  sourceService: text,
  actorId: text,
  resourceType: text,
  resourceId: text,
  correlationId: text,
  sortBy: opt(z.enum(["occurredAt", "recordedAt"])),
  sortDirection: opt(z.enum(["asc", "desc"])),
  record: text,
});

export const ANALYTICS_PERIODS = [7, 30, 90] as const;
export const DEFAULT_ANALYTICS_PERIOD = 30;
export const analyticsSearch = z.object({
  days: opt(z.coerce.number().pipe(z.union(ANALYTICS_PERIODS.map((d) => z.literal(d))))),
});
