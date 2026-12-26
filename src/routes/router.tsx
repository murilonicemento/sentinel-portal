import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
} from "@tanstack/react-router";
import { RequireAuth } from "@/auth/RequireAuth";
import { AuthCallback } from "@/auth/AuthCallback";
import { AppShell } from "@/components/AppShell";
import { UnauthorizedPage } from "@/features/system/UnauthorizedPage";
import { NotFoundPage } from "@/features/system/NotFoundPage";
import { Skeleton } from "@/components/ui/skeleton";
import {
  alertsSearch,
  auditSearch,
  eventsSearch,
  mapSearch,
  notificationsSearch,
  plansSearch,
  riskCatalogSearch,
  riskEvaluationsSearch,
  tenantDetailSearch,
  tenantsSearch,
  analyticsSearch,
} from "./search";

function PendingRoute() {
  return (
    <div className="space-y-4" role="status" aria-label="Carregando">
      <Skeleton className="h-7 w-64" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

const rootRoute = createRootRoute({ component: Outlet, notFoundComponent: NotFoundPage });

const callbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/auth/callback",
  component: AuthCallback,
});
const unauthorizedRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/unauthorized",
  component: UnauthorizedPage,
});

/** Tudo abaixo exige sessão e Platform.Read. */
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "app",
  component: () => (
    <RequireAuth>
      <AppShell>
        <Outlet />
      </AppShell>
    </RequireAuth>
  ),
});

const r = <P extends string>(path: P) => ({ getParentRoute: () => appRoute, path }) as const;

const routes = [
  createRoute({
    ...r("/"),
    component: lazyRouteComponent(() => import("@/features/overview/OverviewPage"), "OverviewPage"),
  }),
  createRoute({
    ...r("/analytics"),
    validateSearch: analyticsSearch,
    component: lazyRouteComponent(() => import("@/features/analytics/AnalyticsPage"), "AnalyticsPage"),
  }),
  createRoute({
    ...r("/tenants"),
    validateSearch: tenantsSearch,
    component: lazyRouteComponent(() => import("@/features/tenants/TenantsPage"), "TenantsPage"),
  }),
  createRoute({
    ...r("/tenants/$tenantId"),
    validateSearch: tenantDetailSearch,
    component: lazyRouteComponent(() => import("@/features/tenants/TenantDetailPage"), "TenantDetailPage"),
  }),
  createRoute({
    ...r("/plans"),
    validateSearch: plansSearch,
    component: lazyRouteComponent(() => import("@/features/plans/PlansPage"), "PlansPage"),
  }),
  createRoute({
    ...r("/events"),
    validateSearch: eventsSearch,
    component: lazyRouteComponent(() => import("@/features/events/EventsPage"), "EventsPage"),
  }),
  createRoute({
    ...r("/alerts"),
    validateSearch: alertsSearch,
    component: lazyRouteComponent(() => import("@/features/alerts/AlertsPage"), "AlertsPage"),
  }),
  createRoute({
    ...r("/alerts/$alertId"),
    component: lazyRouteComponent(() => import("@/features/alerts/AlertDetailPage"), "AlertDetailPage"),
  }),
  createRoute({
    ...r("/notifications"),
    validateSearch: notificationsSearch,
    component: lazyRouteComponent(
      () => import("@/features/notifications/NotificationsPage"),
      "NotificationsPage",
    ),
  }),
  createRoute({
    ...r("/map"),
    validateSearch: mapSearch,
    component: lazyRouteComponent(() => import("@/features/geo/MapPage"), "MapPage"),
  }),
  createRoute({
    ...r("/risk-catalog"),
    validateSearch: riskCatalogSearch,
    component: lazyRouteComponent(() => import("@/features/risk/RiskCatalogPage"), "RiskCatalogPage"),
  }),
  createRoute({
    ...r("/risk-evaluations"),
    validateSearch: riskEvaluationsSearch,
    component: lazyRouteComponent(() => import("@/features/risk/RiskEvaluationsPage"), "RiskEvaluationsPage"),
  }),
  createRoute({
    ...r("/audit"),
    validateSearch: auditSearch,
    component: lazyRouteComponent(() => import("@/features/audit/AuditPage"), "AuditPage"),
  }),
] as const;

export const routeTree = rootRoute.addChildren([
  callbackRoute,
  unauthorizedRoute,
  appRoute.addChildren(routes),
]);

export function createAppRouter() {
  return createRouter({
    routeTree,
    defaultPreload: "intent",
    // Só o código da tela; os dados continuam com o TanStack Query (sem disparar consultas no hover).
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    defaultPendingComponent: PendingRoute,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
