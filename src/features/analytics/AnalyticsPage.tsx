import { getRouteApi, Link } from "@tanstack/react-router";
import { subDays } from "date-fns";
import { useMemo, type ReactNode } from "react";
import { ALERT_STATUSES, useAlertCountsByStatus, useTriggeredWindows } from "@/api/alerts";
import { NOTIFICATION_CHANNELS } from "@/api/channels";
import { useEventStatistics } from "@/api/ingestion";
import { usePlatformAnalytics } from "@/api/reporting";
import { SEVERITY_LEVELS } from "@/api/riskCatalog";
import { MAX_QUOTA_TENANTS, useAllPlans, useAllTenants, useQuotas } from "@/api/tenantsBilling";
import { CountBarChart, ShareChart, TimeSeriesChart } from "@/components/charts";
import { PageHeader } from "@/components/PageHeader";
import { Kpi, KpiStrip } from "@/components/Kpi";
import { statusLabel } from "@/components/StatusBadge";
import { ErrorState } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Segmented } from "@/components/ui/segmented";
import { formatNumber, formatPercent, formatRatio, formatScore } from "@/lib/format";
import { eventTypeLabel } from "@/lib/labels";
import { fillDailySeries, orderBy } from "@/lib/series";
import { ANALYTICS_PERIODS, DEFAULT_ANALYTICS_PERIOD } from "@/routes/search";

const route = getRouteApi("/app/analytics");
const ESCALATION_LEVELS = ["Level1", "Level2", "Level3"] as const;

/** Indicadores de todos os tenants ativos num período, somados no navegador. */
export function AnalyticsPage() {
  const { days = DEFAULT_ANALYTICS_PERIOD } = route.useSearch();
  const navigate = route.useNavigate();
  // O período é fixado quando `days` muda: a chave das consultas não muda a cada render.
  const range = useMemo(() => {
    const to = new Date();
    return { from: subDays(to, days), to };
  }, [days]);
  const filters = useMemo(
    () => ({ StartDate: range.from.toISOString(), EndDate: range.to.toISOString() }),
    [range],
  );

  const tenants = useAllTenants();
  const active = useMemo(
    () => (tenants.data?.items ?? []).filter((t) => t.status === "Active"),
    [tenants.data],
  );
  const tooMany = active.length > MAX_QUOTA_TENANTS;
  const activeIds = useMemo(() => active.map((t) => t.id), [active]);
  const names = useMemo(() => new Map(active.map((t) => [t.id, t.name ?? t.id.slice(0, 8)])), [active]);

  const report = usePlatformAnalytics(activeIds, filters, !!tenants.data && !tooMany);
  const stats = useEventStatistics(filters.StartDate, filters.EndDate);
  // Período anterior do mesmo tamanho, para a tendência dos eventos detectados (uma chamada só).
  const previousStats = useEventStatistics(subDays(range.from, days).toISOString(), filters.StartDate);
  const r = report.data;
  const pendingReport = !r && (tenants.isPending || report.isPending) && !tooMany;
  const attempts = r ? r.successfulDeliveries + r.failedDeliveries : 0;

  return (
    <>
      <PageHeader
        title="Painel analítico"
        description="Eventos, alertas e entregas de todos os tenants ativos, somados no período."
        actions={
          <Segmented
            label="Período"
            value={days}
            options={ANALYTICS_PERIODS.map((d) => ({ value: d, label: `${d} dias` }))}
            onChange={(d) =>
              void navigate({ search: { days: d === DEFAULT_ANALYTICS_PERIOD ? undefined : d } })
            }
          />
        }
      />

      {tenants.error ? (
        <ErrorState error={tenants.error} onRetry={() => void tenants.refetch()} />
      ) : tooMany ? (
        <p className="mb-6 rounded-md border bg-surface p-4 text-sm text-muted-foreground">
          São {formatNumber(active.length)} tenants ativos, mais do que o painel soma de uma vez (
          {MAX_QUOTA_TENANTS}). Veja os relatórios de cada um no{" "}
          <Link to="/tenants" search={{ status: "Active" }} className="text-primary hover:underline">
            detalhe do tenant
          </Link>
          .
        </p>
      ) : report.error ? (
        <ErrorState error={report.error} onRetry={() => void report.refetch()} />
      ) : null}

      <div className="space-y-6">
        <KpiStrip>
          <Kpi
            label="Eventos detectados"
            value={formatNumber(stats.data?.totalEvents)}
            trend={
              stats.data && previousStats.data
                ? {
                    current: stats.data.totalEvents ?? 0,
                    previous: previousStats.data.totalEvents ?? 0,
                    label: `vs. ${days} dias anteriores`,
                  }
                : undefined
            }
            loading={stats.isPending}
          />
          <Kpi
            label="Eventos processados"
            value={formatNumber(r?.processedEvents)}
            hint="Pelo reporting, nos tenants ativos"
            loading={pendingReport}
          />
          <Kpi
            label="Alertas"
            value={formatNumber(r?.alertCount)}
            hint="Janelas abertas no período"
            loading={pendingReport}
          />
          <Kpi
            label="Entregas com sucesso"
            value={attempts ? formatRatio(r!.successfulDeliveries / attempts) : "—"}
            hint={
              r
                ? `${formatNumber(r.successfulDeliveries)} de ${formatNumber(attempts)} com resultado final`
                : undefined
            }
            loading={pendingReport}
          />
          <Kpi
            label="Score médio de risco"
            value={formatScore(r?.averageRiskScore)}
            hint={r?.maxRiskScore != null ? `Máximo ${formatScore(r.maxRiskScore)}` : undefined}
            loading={pendingReport}
          />
          <Kpi
            label="Tenants ativos"
            value={formatNumber(tenants.data ? active.length : undefined)}
            hint="Somados neste painel"
            loading={tenants.isPending}
          />
        </KpiStrip>

        <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
          <ChartCard
            title="Eventos por dia"
            description="Eventos processados pelo reporting, por dia (UTC)."
            loading={pendingReport}
          >
            {r && <TimeSeriesChart data={fillDailySeries(r.timeSeries, range.from, range.to)} height={280} />}
          </ChartCard>
          <ChartCard
            title="Eventos detectados por tipo"
            description="Estatísticas da ingestão no período."
            loading={stats.isPending}
            error={stats.error}
            onRetry={() => void stats.refetch()}
          >
            {stats.data && (
              <CountBarChart
                data={Object.entries(stats.data.totalByType ?? {}).map(([key, count]) => ({
                  key: eventTypeLabel(key),
                  count,
                }))}
                label="Tipo de evento"
                valueLabel="Eventos"
                categoryWidth={124}
              />
            )}
          </ChartCard>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <ChartCard title="Alertas por severidade" loading={pendingReport}>
            {r && (
              <CountBarChart
                data={orderBy(r.severities, SEVERITY_LEVELS).map((d) => ({ ...d, key: statusLabel(d.key) }))}
                order="given"
                label="Severidade"
                valueLabel="Alertas"
                categoryWidth={80}
              />
            )}
          </ChartCard>
          <ChartCard
            title="Entregas por canal"
            description="Tentativas de notificação."
            loading={pendingReport}
          >
            {r && <ShareChart data={r.channels} label="Canal" colorOrder={NOTIFICATION_CHANNELS} />}
          </ChartCard>
          <AlertStatusCard />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard title="Tenants com mais eventos" loading={pendingReport}>
            {r && (
              <CountBarChart
                data={r.byTenant
                  .filter((t) => t.processedEvents > 0)
                  .map((t) => ({ key: names.get(t.tenantId) ?? t.tenantId, count: t.processedEvents }))}
                label="Tenant"
                valueLabel="Eventos"
                maxItems={8}
                categoryWidth={200}
              />
            )}
          </ChartCard>
          <ChartCard title="Alertas por região" loading={pendingReport}>
            {r && (
              <CountBarChart
                data={r.regions}
                label="Região"
                valueLabel="Alertas"
                maxItems={8}
                categoryWidth={130}
              />
            )}
          </ChartCard>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard
            title="Entregas com sucesso por tenant"
            description="Taxa de entrega de cada tenant com tentativas no período."
            loading={pendingReport}
          >
            {r && (
              <CountBarChart
                data={r.byTenant
                  .filter((t) => t.alertCount > 0)
                  .map((t) => ({
                    key: names.get(t.tenantId) ?? t.tenantId,
                    count: Math.round(t.deliveryRate * 1000) / 10,
                  }))}
                label="Tenant"
                valueLabel="Entregas com sucesso"
                format={(n) => formatPercent(n)}
                domainMax={100}
                maxItems={8}
                categoryWidth={200}
              />
            )}
          </ChartCard>
          <EscalationCard />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <QuotaUsageCard tenantIds={activeIds} names={names} enabled={!!tenants.data && !tooMany} />
          <PlansCard />
        </div>

        {r && r.failed > 0 && (
          <p className="text-xs text-muted-foreground">
            Não foi possível ler o relatório de {formatNumber(r.failed)} tenant(s); os totais estão sem eles.
          </p>
        )}
      </div>
    </>
  );
}

function ChartCard({
  title,
  description,
  loading,
  error,
  onRetry,
  children,
}: {
  title: string;
  description?: string;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : loading ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

function AlertStatusCard() {
  const q = useAlertCountsByStatus();
  const data = q.counts.flatMap(({ status, count }) =>
    count === undefined ? [] : [{ key: statusLabel(status), count }],
  );
  return (
    <ChartCard
      title="Janelas de alerta por status"
      description="Agora, sem filtro de período (a API não filtra por data)."
      loading={q.isPending}
      error={q.error}
      onRetry={q.refetch}
    >
      <CountBarChart
        data={orderBy(data, ALERT_STATUSES.map(statusLabel))}
        order="given"
        label="Status"
        valueLabel="Janelas"
        categoryWidth={80}
      />
    </ChartCard>
  );
}

function EscalationCard() {
  const q = useTriggeredWindows();
  const data = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of q.data?.items ?? []) {
      const level = w.escalationLevel ?? "Sem nível";
      counts.set(level, (counts.get(level) ?? 0) + 1);
    }
    return orderBy(
      [...counts].map(([key, count]) => ({ key, count })),
      ESCALATION_LEVELS,
    ).map((d) => ({ ...d, key: statusLabel(d.key) }));
  }, [q.data]);
  return (
    <ChartCard
      title="Escalonamento dos alertas disparados"
      description="Janelas disparadas agora, por nível."
      loading={q.isPending}
      error={q.error}
      onRetry={() => void q.refetch()}
    >
      <CountBarChart data={data} order="given" label="Nível" valueLabel="Janelas" categoryWidth={80} />
    </ChartCard>
  );
}

function QuotaUsageCard({
  tenantIds,
  names,
  enabled,
}: {
  tenantIds: string[];
  names: Map<string, string>;
  enabled: boolean;
}) {
  const q = useQuotas(tenantIds, enabled);
  const data = (q.data ?? []).map((quota) => ({
    key: names.get(quota.tenantId) ?? quota.tenantId,
    count: Math.round(quota.events.percentage * 10) / 10,
  }));
  return (
    <ChartCard
      title="Uso da cota de eventos"
      description="Período atual de cobrança de cada tenant ativo."
      loading={!q.data && q.isPending && tenantIds.length > 0}
      error={q.error}
      onRetry={() => void q.refetch()}
    >
      <CountBarChart
        data={data}
        label="Tenant"
        valueLabel="Cota usada"
        format={(n) => formatPercent(n)}
        domainMax={100}
        maxItems={8}
        categoryWidth={200}
      />
    </ChartCard>
  );
}

function PlansCard() {
  const tenants = useAllTenants();
  const plans = useAllPlans();
  const data = useMemo(() => {
    const names = new Map((plans.data?.items ?? []).map((p) => [p.id, p.name ?? p.id.slice(0, 8)]));
    const counts = new Map<string, number>();
    for (const t of tenants.data?.items ?? []) {
      const plan = (t.planId && names.get(t.planId)) || "Sem plano";
      counts.set(plan, (counts.get(plan) ?? 0) + 1);
    }
    return [...counts].map(([key, count]) => ({ key, count }));
  }, [tenants.data, plans.data]);
  return (
    <ChartCard
      title="Tenants por plano"
      description="Todos os status."
      loading={tenants.isPending || plans.isPending}
      error={tenants.error ?? plans.error}
      onRetry={() => {
        void tenants.refetch();
        void plans.refetch();
      }}
    >
      <CountBarChart data={data} label="Plano" valueLabel="Tenants" categoryWidth={130} />
    </ChartCard>
  );
}
