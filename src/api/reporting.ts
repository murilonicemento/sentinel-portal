import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { components, paths } from "./generated/reporting";
import { downloadFile, serviceClient, unwrap } from "./client";
import { LONG_STALE_TIME } from "./queryClient";
import { mapWithConcurrency } from "@/lib/concurrency";

export type DashboardSummary = NonNullable<components["schemas"]["DashboardSummaryDTO"]>;
type AnalyticsReportDTO = NonNullable<components["schemas"]["AnalyticsReportDTO"]>;
export type MetricCount = components["schemas"]["MetricCountDTO"];
/** O contrato tipa channels, severities e timeSeries como unknown[]: normalizamos para MetricCount. */
export type AnalyticsReport = Omit<
  AnalyticsReportDTO,
  "regions" | "channels" | "severities" | "timeSeries"
> & {
  regions: MetricCount[];
  channels: MetricCount[];
  severities: MetricCount[];
  timeSeries: MetricCount[];
};

export function toMetricCounts(values: readonly unknown[] | null | undefined): MetricCount[] {
  return (values ?? []).flatMap((v) => {
    const o = v as Partial<MetricCount> | null;
    return o && typeof o.key === "string" && typeof o.count === "number"
      ? [{ key: o.key, count: o.count }]
      : [];
  });
}
export type ProcessingStatus = NonNullable<components["schemas"]["ProcessingStatusDTO"]>;
const api = serviceClient<paths>();

export interface AnalyticsFilters {
  Region?: string;
  EventType?: string;
  Severity?: string;
  Channel?: string;
  Status?: string;
  StartDate?: string;
  EndDate?: string;
}

export const useReportSummary = (tenantId: string) =>
  useQuery({
    queryKey: ["reporting", tenantId, "summary"],
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/reporting/tenants/{tenantId}/summary", {
        params: { path: { tenantId } },
      });
      return unwrap(data) as DashboardSummary;
    },
  });

export const useProcessingStatus = (tenantId: string) =>
  useQuery({
    queryKey: ["reporting", tenantId, "processing-status"],
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/reporting/tenants/{tenantId}/processing-status", {
        params: { path: { tenantId } },
      });
      return unwrap(data) as ProcessingStatus;
    },
  });

async function getAnalytics(tenantId: string, filters: AnalyticsFilters): Promise<AnalyticsReport> {
  const { data } = await api.GET("/api/v1/reporting/tenants/{tenantId}/analytics", {
    params: { path: { tenantId }, query: filters },
  });
  const report = unwrap(data) as AnalyticsReportDTO;
  return {
    ...report,
    regions: toMetricCounts(report.regions),
    channels: toMetricCounts(report.channels),
    severities: toMetricCounts(report.severities),
    timeSeries: toMetricCounts(report.timeSeries),
  };
}

export const useAnalytics = (tenantId: string, filters: AnalyticsFilters) =>
  useQuery({
    queryKey: ["reporting", tenantId, "analytics", filters],
    queryFn: () => getAnalytics(tenantId, filters),
    placeholderData: keepPreviousData,
  });

/** A soma dos relatórios de vários tenants, mais o total de eventos de cada um. */
export interface PlatformAnalytics {
  processedEvents: number;
  alertCount: number;
  successfulDeliveries: number;
  failedDeliveries: number;
  /** Média dos scores ponderada pelo número de alertas de cada tenant. */
  averageRiskScore: number | null;
  maxRiskScore: number | null;
  regions: MetricCount[];
  channels: MetricCount[];
  severities: MetricCount[];
  timeSeries: MetricCount[];
  byTenant: { tenantId: string; processedEvents: number; alertCount: number; deliveryRate: number }[];
}

function sumByKey(lists: MetricCount[][]): MetricCount[] {
  const totals = new Map<string, number>();
  for (const list of lists) for (const m of list) totals.set(m.key, (totals.get(m.key) ?? 0) + m.count);
  return [...totals].map(([key, count]) => ({ key, count }));
}

export function mergeAnalytics(reports: AnalyticsReport[]): PlatformAnalytics {
  const sum = (f: (r: AnalyticsReport) => number) => reports.reduce((s, r) => s + f(r), 0);
  const alertCount = sum((r) => r.alertCount);
  const withAlerts = reports.filter((r) => r.alertCount > 0);
  return {
    processedEvents: sum((r) => r.processedEvents),
    alertCount,
    successfulDeliveries: sum((r) => r.successfulDeliveries),
    failedDeliveries: sum((r) => r.failedDeliveries),
    averageRiskScore: alertCount ? sum((r) => r.averageRiskScore * r.alertCount) / alertCount : null,
    maxRiskScore: withAlerts.length ? Math.max(...withAlerts.map((r) => r.maxRiskScore)) : null,
    regions: sumByKey(reports.map((r) => r.regions)),
    channels: sumByKey(reports.map((r) => r.channels)),
    severities: sumByKey(reports.map((r) => r.severities)),
    timeSeries: sumByKey(reports.map((r) => r.timeSeries)),
    byTenant: reports.map((r) => ({
      tenantId: r.tenantId,
      processedEvents: r.processedEvents,
      alertCount: r.alertCount,
      deliveryRate: r.deliveryRate,
    })),
  };
}

/**
 * Relatório da plataforma: não há endpoint global, então é um analytics por tenant (no máximo 4
 * chamadas por vez), somado. Tenants que falham ficam de fora e são contados em `failed`.
 */
export const usePlatformAnalytics = (tenantIds: string[], filters: AnalyticsFilters, enabled: boolean) =>
  useQuery({
    queryKey: ["reporting", "platform", "analytics", tenantIds, filters],
    enabled: enabled && tenantIds.length > 0,
    staleTime: LONG_STALE_TIME,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const results = await mapWithConcurrency(tenantIds, 4, (id) => getAnalytics(id, filters));
      const reports = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      const failed = results.length - reports.length;
      if (reports.length === 0 && failed > 0) {
        throw (results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason;
      }
      return { ...mergeAnalytics(reports), failed };
    },
  });

export function exportReport(tenantId: string, filters: AnalyticsFilters, format: "csv" | "json") {
  return downloadFile(
    `/api/v1/reporting/tenants/${encodeURIComponent(tenantId)}/exports`,
    { ...filters, format },
    `reporting-${tenantId}.${format}`,
  );
}
