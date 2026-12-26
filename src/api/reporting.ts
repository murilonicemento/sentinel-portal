import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { components, paths } from "./generated/reporting";
import { downloadFile, serviceClient, unwrap } from "./client";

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

export const useAnalytics = (tenantId: string, filters: AnalyticsFilters) =>
  useQuery({
    queryKey: ["reporting", tenantId, "analytics", filters],
    queryFn: async () => {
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
      } satisfies AnalyticsReport;
    },
    placeholderData: keepPreviousData,
  });

export function exportReport(tenantId: string, filters: AnalyticsFilters, format: "csv" | "json") {
  return downloadFile(
    `/api/v1/reporting/tenants/${encodeURIComponent(tenantId)}/exports`,
    { ...filters, format },
    `reporting-${tenantId}.${format}`,
  );
}
