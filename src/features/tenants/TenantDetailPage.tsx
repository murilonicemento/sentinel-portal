import { getRouteApi, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useTenant, useTenantQuota, usePlanNames, type Tenant } from "@/api/tenantsBilling";
import { DateTime } from "@/components/DateTime";
import { PageHeader } from "@/components/PageHeader";
import { ShortId } from "@/components/ShortId";
import { StatusBadge } from "@/components/StatusBadge";
import { ErrorState } from "@/components/states";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatNumber, formatPercent } from "@/lib/format";
import { QuotaBar } from "./QuotaBar";
import { TenantReports } from "@/features/reports/TenantReports";
import { AuditExplorer, type AuditUiFilters } from "@/features/audit/AuditExplorer";

const route = getRouteApi("/app/tenants/$tenantId");

type Tab = "summary" | "quota" | "reports" | "audit";

export function TenantDetailPage() {
  const { tenantId } = route.useParams();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const tenant = useTenant(tenantId);
  const tab: Tab = search.tab ?? "summary";

  if (tenant.error) {
    return (
      <>
        <BackLink />
        <ErrorState error={tenant.error} onRetry={() => void tenant.refetch()} />
      </>
    );
  }

  const t = tenant.data;
  const auditFilters: AuditUiFilters = {
    scope: tenantId,
    from: search.from,
    to: search.to,
    eventType: search.auditEventType,
    sourceService: search.sourceService,
    actorId: search.actorId,
    resourceType: search.resourceType,
    resourceId: search.resourceId,
    correlationId: search.correlationId,
    sortBy: search.sortBy,
    sortDirection: search.sortDirection,
    page: search.page,
    pageSize: search.pageSize,
    record: search.record,
  };

  return (
    <>
      <BackLink />
      <PageHeader
        title={t?.name ?? "Tenant"}
        description={
          t ? (
            <span className="flex flex-wrap items-center gap-2">
              <StatusBadge value={t.status} /> {t.region} · {t.timeZone} · <ShortId id={t.id} />
            </span>
          ) : (
            <Skeleton className="h-4 w-64" />
          )
        }
      />
      <Tabs value={tab} onValueChange={(v) => void navigate({ search: { tab: v as Tab } })}>
        <TabsList>
          <TabsTrigger value="summary">Resumo</TabsTrigger>
          <TabsTrigger value="quota">Cota</TabsTrigger>
          <TabsTrigger value="reports">Relatórios</TabsTrigger>
          <TabsTrigger value="audit">Auditoria</TabsTrigger>
        </TabsList>
        <TabsContent value="summary">
          {t ? <TenantSummary tenant={t} /> : <Skeleton className="h-48 w-full" />}
        </TabsContent>
        <TabsContent value="quota">
          <TenantQuotaPanel tenantId={tenantId} />
        </TabsContent>
        <TabsContent value="reports">
          <TenantReports
            tenantId={tenantId}
            filters={{
              StartDate: search.start,
              EndDate: search.end,
              Region: search.region,
              Severity: search.severity,
              Channel: search.channel,
              EventType: search.eventType,
            }}
            onChange={(f) =>
              void navigate({
                search: (prev) => ({
                  ...prev,
                  start: f.StartDate,
                  end: f.EndDate,
                  region: f.Region,
                  severity: f.Severity,
                  channel: f.Channel,
                  eventType: f.EventType,
                }),
              })
            }
          />
        </TabsContent>
        <TabsContent value="audit">
          <AuditExplorer
            filters={auditFilters}
            fixedScope
            onChange={(patch) =>
              void navigate({
                search: (prev) => {
                  const { eventType, scope: _scope, ...rest } = patch;
                  void _scope;
                  return { ...prev, ...rest, ...("eventType" in patch ? { auditEventType: eventType } : {}) };
                },
              })
            }
          />
        </TabsContent>
      </Tabs>
    </>
  );
}

function BackLink() {
  return (
    <Link
      to="/tenants"
      className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ChevronLeft className="size-4" aria-hidden /> Tenants
    </Link>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[11rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function TenantSummary({ tenant }: { tenant: Tenant }) {
  const plans = usePlanNames();
  const plan = plans.get(tenant.planId);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Tenant</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y">
            <Row label="Id">
              <ShortId id={tenant.id} />
            </Row>
            <Row label="Nome">{tenant.name}</Row>
            <Row label="Status">
              <StatusBadge value={tenant.status} />
            </Row>
            <Row label="Região">{tenant.region}</Row>
            <Row label="Fuso">{tenant.timeZone}</Row>
            <Row label="Criado em">
              <DateTime value={tenant.createdAt} timeZone={tenant.timeZone} />
            </Row>
            <Row label="Atualizado em">
              <DateTime value={tenant.updatedAt} timeZone={tenant.timeZone} />
            </Row>
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Plano</CardTitle>
        </CardHeader>
        <CardContent>
          {!plan ? (
            <p className="text-sm text-muted-foreground">
              Plano <ShortId id={tenant.planId} /> não encontrado na lista de planos.
            </p>
          ) : (
            <dl className="divide-y">
              <Row label="Nome">
                {plan.name}{" "}
                {!plan.isActive && <span className="text-xs text-muted-foreground">(inativo)</span>}
              </Row>
              <Row label="Eventos por mês">{formatNumber(plan.maxEventsPerMonth)}</Row>
              <Row label="Alertas por mês">{formatNumber(plan.maxAlertsPerMonth)}</Row>
              <Row label="Requisições de API por mês">{formatNumber(plan.maxApiRequestsPerMonth)}</Row>
              <Row label="Canais por mês">{formatNumber(plan.maxChannelsPerMonth)}</Row>
              <Row label="Aviso em">{formatPercent(plan.softLimitPercentage)}</Row>
              <Row label="Bloqueio em">{formatPercent(plan.hardLimitPercentage)}</Row>
            </dl>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TenantQuotaPanel({ tenantId }: { tenantId: string }) {
  const q = useTenantQuota(tenantId);
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data) return <Skeleton className="h-40 w-full" />;
  const quota = q.data;
  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        Período <strong className="tabular-nums">{quota.period}</strong>
        <span className="text-muted-foreground">(mês civil no fuso do tenant)</span>
        <StatusBadge value={quota.status} />
      </p>
      {quota.events.status === "HardLimit" && (
        <p
          role="note"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
        >
          A cota de eventos chegou ao limite de bloqueio: a ingestão recusa novas coletas deste tenant.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <QuotaBar resource="events" quota={quota.events} />
        <QuotaBar resource="alerts" quota={quota.alerts} />
        <QuotaBar resource="apiRequests" quota={quota.apiRequests} />
        <QuotaBar resource="channels" quota={quota.channels} />
      </div>
    </div>
  );
}
