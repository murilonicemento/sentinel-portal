import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import type { components, paths } from "./generated/alert-orchestrator";
import { fetchAllPages, serviceClient, toPaged, unwrap } from "./client";

export type AlertWindow = NonNullable<components["schemas"]["AlertWindowDTO"]>;
export type Signal = components["schemas"]["SignalDTO"];

export const ALERT_STATUSES = ["Open", "Triggered", "Closed", "Expired"] as const;

const api = serviceClient<paths>();

export interface AlertFilters {
  region?: string;
  status?: string;
  page: number;
  pageSize: number;
}

async function getWindows({ region, status, page, pageSize }: AlertFilters) {
  const { data } = await api.GET("/api/v1/alert-orchestrator/alert-windows", {
    params: { query: { region, status, page, pageSize } },
  });
  return toPaged<AlertWindow>(unwrap(data));
}

/** A API exige `region` ou `status`; sem nenhum dos dois a consulta não sai. */
export const useAlertWindows = (filters: AlertFilters, options: { staleTime?: number } = {}) =>
  useQuery({
    queryKey: ["alert-windows", "list", filters],
    queryFn: () => getWindows(filters),
    enabled: !!(filters.region || filters.status),
    placeholderData: keepPreviousData,
    ...options,
  });

export const useAlertWindow = (id: string) =>
  useQuery({
    queryKey: ["alert-windows", "one", id],
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/alert-orchestrator/alert-windows/{id}", {
        params: { path: { id } },
      });
      return unwrap(data) as AlertWindow;
    },
  });

/** Janelas disparadas (até 250), para colorir as regiões do mapa. */
export const useTriggeredWindows = () =>
  useQuery({
    queryKey: ["alert-windows", "triggered-all"],
    queryFn: () => fetchAllPages((page) => getWindows({ status: "Triggered", page, pageSize: 50 }), 5),
  });

/** Janelas por status agora: uma chamada com pageSize=1 por status, usando totalItems. */
export function useAlertCountsByStatus() {
  return useQueries({
    queries: ALERT_STATUSES.map((status) => ({
      queryKey: ["alert-windows", "count", status],
      queryFn: async () => (await getWindows({ status, page: 1, pageSize: 1 })).totalItems,
    })),
    combine: (results) => ({
      counts: ALERT_STATUSES.map((status, i) => ({ status, count: results[i]?.data })),
      isPending: results.some((r) => r.isPending),
      error: results.find((r) => r.error)?.error ?? null,
      refetch: () => results.forEach((r) => void r.refetch()),
    }),
  });
}
