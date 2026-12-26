import { keepPreviousData, useQuery, useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import type { components, paths } from "./generated/tenants-billing";
import { fetchAllPages, serviceClient, toPaged, unwrap } from "./client";
import { LONG_STALE_TIME } from "./queryClient";
import { mapWithConcurrency } from "@/lib/concurrency";

export type Tenant = NonNullable<components["schemas"]["TenantDTO"]>;
export type Plan = NonNullable<components["schemas"]["PlanDTO"]>;
export type TenantQuota = NonNullable<components["schemas"]["TenantQuotaDTO"]>;
export type ResourceQuota = components["schemas"]["ResourceQuotaDTO"];

export const TENANT_STATUSES = ["Active", "Suspended", "Canceled", "Pending"] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

const api = serviceClient<paths>();

export async function getTenantsPage(page: number, pageSize: number, status?: string) {
  const { data } = await api.GET("/api/v1/tenants-billing/tenants", {
    params: { query: { page, pageSize, status } },
  });
  return toPaged<Tenant>(unwrap(data));
}

export const useTenants = (page: number, pageSize: number, status?: string) =>
  useQuery({
    queryKey: ["tenants", "list", page, pageSize, status],
    queryFn: () => getTenantsPage(page, pageSize, status),
    placeholderData: keepPreviousData,
  });

export const useTenant = (tenantId: string) =>
  useQuery({
    queryKey: ["tenants", "one", tenantId],
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/tenants-billing/tenants/{tenantId}", {
        params: { path: { tenantId } },
      });
      return unwrap(data) as Tenant;
    },
  });

async function getQuota(tenantId: string) {
  const { data } = await api.GET("/api/v1/tenants-billing/tenants/{tenantId}/quota", {
    params: { path: { tenantId } },
  });
  return unwrap(data) as TenantQuota;
}

export const useTenantQuota = (tenantId: string) =>
  useQuery({ queryKey: ["tenants", "quota", tenantId], queryFn: () => getQuota(tenantId) });

/** Todos os tenants (pageSize 50), uma vez, com cache de 5 minutos: o mapa de id para nome. */
export const useAllTenants = () =>
  useQuery({
    queryKey: ["tenants", "all"],
    queryFn: () => fetchAllPages((page) => getTenantsPage(page, 50)),
    staleTime: LONG_STALE_TIME,
  });

export function useTenantNames() {
  const { data } = useAllTenants();
  return useMemo(() => {
    const map = new Map<string, Tenant>();
    for (const t of data?.items ?? []) map.set(t.id, t);
    return map;
  }, [data]);
}

/** Tenants por status: uma chamada com pageSize=1 por status, usando totalItems. */
export function useTenantCountsByStatus() {
  return useQueries({
    queries: TENANT_STATUSES.map((status) => ({
      queryKey: ["tenants", "count", status],
      queryFn: async () => (await getTenantsPage(1, 1, status)).totalItems,
    })),
    combine: (results) => ({
      counts: TENANT_STATUSES.map((status, i) => ({ status, count: results[i]?.data })),
      isPending: results.some((r) => r.isPending),
      error: results.find((r) => r.error)?.error ?? null,
      refetch: () => results.forEach((r) => void r.refetch()),
    }),
  });
}

export const MAX_QUOTA_TENANTS = 50;

/** Cotas dos tenants informados, no máximo 4 chamadas simultâneas (guia, seção 10.2). */
export const useQuotas = (tenantIds: string[], enabled: boolean) =>
  useQuery({
    queryKey: ["tenants", "quotas", tenantIds],
    enabled: enabled && tenantIds.length > 0,
    staleTime: LONG_STALE_TIME,
    queryFn: async () => {
      const results = await mapWithConcurrency(tenantIds, 4, getQuota);
      return results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    },
  });

async function getPlansPage(page: number, pageSize: number) {
  const { data } = await api.GET("/api/v1/tenants-billing/plans", { params: { query: { page, pageSize } } });
  return toPaged<Plan>(unwrap(data));
}

export const usePlans = (page: number, pageSize: number) =>
  useQuery({
    queryKey: ["plans", "list", page, pageSize],
    queryFn: () => getPlansPage(page, pageSize),
    placeholderData: keepPreviousData,
  });

/** Não há GET de um plano por id: lista em cache, cruzada pelo planId. */
export const useAllPlans = () =>
  useQuery({
    queryKey: ["plans", "all"],
    queryFn: () => fetchAllPages((page) => getPlansPage(page, 50)),
    staleTime: LONG_STALE_TIME,
  });

export function usePlanNames() {
  const { data } = useAllPlans();
  return useMemo(() => new Map((data?.items ?? []).map((p) => [p.id, p])), [data]);
}
