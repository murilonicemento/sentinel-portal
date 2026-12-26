import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { components, paths } from "./generated/audit-compliance";
import { serviceClient, toPaged, unwrap } from "./client";

export type AuditRecordSummary = components["schemas"]["AuditRecordSummaryDTO"];
export type AuditRecordDetail = NonNullable<components["schemas"]["AuditRecordDetailDTO"]>;

/** Registros que não pertencem a nenhum tenant (catálogo, planos). */
export const PLATFORM_SCOPE = "platform";

export const AUDIT_EVENT_TYPES = [
  "TenantCreated",
  "TenantUpdated",
  "PlanCreated",
  "PlanChanged",
  "AlertTriggered",
  "AlertDispatched",
  "AlertConfirmed",
  "NotificationSent",
  "NotificationFailed",
  "RiskUpdated",
  "RiskCatalogChanged",
  "RiskCatalogPublished",
  "RiskModelUpdated",
  "DataSourceRegistered",
  "DeadLetterReprocessed",
  "AuditExportRequested",
  "AuditExportDownloaded",
] as const;

export const MAX_AUDIT_RANGE_DAYS = 90;

const api = serviceClient<paths>();

export interface AuditFilters {
  from: string;
  to: string;
  eventType?: string;
  actorId?: string;
  sourceService?: string;
  resourceType?: string;
  resourceId?: string;
  correlationId?: string;
  sortBy?: "occurredAt" | "recordedAt";
  sortDirection?: "asc" | "desc";
  page: number;
  pageSize: number;
}

/** `scope` vira o cabeçalho X-Tenant-Id: o UUID de um tenant ou `platform`. */
export const useAuditRecords = (scope: string | undefined, filters: AuditFilters, enabled = true) =>
  useQuery({
    queryKey: ["audit", scope, "records", filters],
    enabled: enabled && !!scope,
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/audit-compliance/records", {
        params: { header: { "X-Tenant-Id": scope! }, query: filters },
      });
      return toPaged<AuditRecordSummary>(unwrap(data));
    },
    placeholderData: keepPreviousData,
  });

export const useAuditRecord = (scope: string | undefined, id: string | undefined) =>
  useQuery({
    queryKey: ["audit", scope, "record", id],
    enabled: !!scope && !!id,
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/audit-compliance/records/{id}", {
        params: { header: { "X-Tenant-Id": scope! }, path: { id: id! } },
      });
      return unwrap(data) as AuditRecordDetail;
    },
  });
