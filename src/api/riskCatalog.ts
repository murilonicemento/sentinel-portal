import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { components, paths } from "./generated/risk-catalog";
import { fetchAllPages, serviceClient, toPaged, unwrap } from "./client";
import { LONG_STALE_TIME } from "./queryClient";

export type EventType = NonNullable<components["schemas"]["EventTypeDTO"]>;
export type SeverityCriterion = components["schemas"]["SeverityCriterionDTO"];
export type RiskMatrixEntry = NonNullable<components["schemas"]["RiskMatrixDTO"]>;
export type IdfCurve = NonNullable<components["schemas"]["IDFCurvesDTO"]>;
export type Region = NonNullable<components["schemas"]["RegionalRiskParametersDTO"]>;

export const SEVERITY_LEVELS = ["Low", "Moderate", "High", "Extreme"] as const;
export const RISK_LEVELS = ["Low", "Medium", "High", "Critical"] as const;

const api = serviceClient<paths>();

async function getEventTypes(page: number, pageSize: number, isActive?: boolean) {
  const { data } = await api.GET("/api/v1/risk-catalog/event-types", {
    params: { query: { isActive, page, pageSize } },
  });
  return toPaged<EventType>(unwrap(data));
}

export const useEventTypes = (page: number, pageSize: number, isActive?: boolean) =>
  useQuery({
    queryKey: ["risk-catalog", "event-types", page, pageSize, isActive],
    queryFn: () => getEventTypes(page, pageSize, isActive),
    placeholderData: keepPreviousData,
  });

export const useAllEventTypes = () =>
  useQuery({
    queryKey: ["risk-catalog", "event-types", "all"],
    queryFn: () => fetchAllPages((page) => getEventTypes(page, 50)),
    staleTime: LONG_STALE_TIME,
  });

export const useSeverityCriteria = (f: {
  eventTypeCode?: string;
  version?: number;
  page: number;
  pageSize: number;
}) =>
  useQuery({
    queryKey: ["risk-catalog", "severity-criteria", f],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const query = { version: f.version, page: f.page, pageSize: f.pageSize };
      const { data } = f.eventTypeCode
        ? await api.GET("/api/v1/risk-catalog/event-types/{code}/severity-criteria", {
            params: { path: { code: f.eventTypeCode }, query },
          })
        : await api.GET("/api/v1/risk-catalog/severity-criteria", { params: { query } });
      return toPaged<SeverityCriterion>(unwrap(data));
    },
  });

/** A matriz inteira de uma versão (todas as páginas), para montar a grade. */
export const useRiskMatrix = (version?: number) =>
  useQuery({
    queryKey: ["risk-catalog", "risk-matrix-entries", version],
    placeholderData: keepPreviousData,
    queryFn: () =>
      fetchAllPages(async (page) => {
        const { data } = await api.GET("/api/v1/risk-catalog/risk-matrix-entries", {
          params: { query: { version, page, pageSize: 50 } },
        });
        return toPaged<RiskMatrixEntry>(unwrap(data));
      }, 10),
  });

export const useIdfCurve = (q: { eventTypeCode: string; returnPeriodYears: number } | null) =>
  useQuery({
    queryKey: ["risk-catalog", "idf-curves", q],
    enabled: !!q,
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/risk-catalog/idf-curves", { params: { query: q! } });
      return unwrap(data) as IdfCurve;
    },
  });

async function getRegions(page: number, pageSize: number) {
  const { data } = await api.GET("/api/v1/risk-catalog/regional-risk-parameters", {
    params: { query: { page, pageSize } },
  });
  return toPaged<Region>(unwrap(data));
}

export const useRegions = (page: number, pageSize: number) =>
  useQuery({
    queryKey: ["risk-catalog", "regions", page, pageSize],
    queryFn: () => getRegions(page, pageSize),
    placeholderData: keepPreviousData,
  });

/** Todas as regiões, em cache: select de região dos alertas e camada do mapa. */
export const useAllRegions = () =>
  useQuery({
    queryKey: ["risk-catalog", "regions", "all"],
    queryFn: () => fetchAllPages((page) => getRegions(page, 50)),
    staleTime: LONG_STALE_TIME,
  });

export function useRegionByCode() {
  const { data } = useAllRegions();
  return useMemo(
    () => new Map((data?.items ?? []).flatMap((r) => (r.regionCode ? [[r.regionCode, r] as const] : []))),
    [data],
  );
}
