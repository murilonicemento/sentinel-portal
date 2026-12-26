import { Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { subHours } from "date-fns";
import { ArrowRight } from "lucide-react";
import { useMemo, useState } from "react";
import { useAlertWindows, type AlertWindow } from "@/api/alerts";
import { useDetectedEvents, useEventStatistics, type DetectedEvent } from "@/api/ingestion";
import { MAX_QUOTA_TENANTS, useAllTenants, useQuotas, useTenantCountsByStatus } from "@/api/tenantsBilling";
import { LONG_STALE_TIME } from "@/api/queryClient";
import { CountBarChart } from "@/components/charts";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { Kpi, KpiStrip } from "@/components/Kpi";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { TenantName } from "@/components/TenantName";
import { EmptyState, ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cardActionClass,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDecimal, formatNumber, formatPercent, formatScore } from "@/lib/format";
import { domainLabel, eventTypeLabel } from "@/lib/labels";
import { QuotaBar } from "@/features/tenants/QuotaBar";

/** Janelas de 24 h fixadas na montagem: as chaves das consultas não mudam a cada render. */
function useLast24h() {
  const [range] = useState(() => {
    const now = new Date();
    return {
      from: subHours(now, 24).toISOString(),
      to: now.toISOString(),
      previousFrom: subHours(now, 48).toISOString(),
    };
  });
  return range;
}

export function OverviewPage() {
  return (
    <>
      <PageHeader
        title="Visão geral"
        description="O que pede atenção agora, em todos os tenants."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/analytics">
              Painel analítico <ArrowRight aria-hidden />
            </Link>
          </Button>
        }
      />
      <div className="space-y-6">
        <SituationNow />
        <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
          <TriggeredAlerts />
          <EventsLast24h />
        </div>
        <TenantsNearLimit />
        <LatestEvents />
      </div>
    </>
  );
}

/** A primeira linha responde "está tudo bem?": alertas disparados, janelas abertas, eventos e tenants. */
function SituationNow() {
  const range = useLast24h();
  const triggered = useAlertWindows({ status: "Triggered", page: 1, pageSize: 1 });
  const open = useAlertWindows({ status: "Open", page: 1, pageSize: 1 });
  const events = useEventStatistics(range.from, range.to);
  const previous = useEventStatistics(range.previousFrom, range.from);
  const tenants = useTenantCountsByStatus();
  const count = (s: string) => tenants.counts.find((c) => c.status === s)?.count;
  const others = [
    ["Suspended", "suspenso", "suspensos"],
    ["Pending", "pendente", "pendentes"],
    ["Canceled", "cancelado", "cancelados"],
  ] as const;

  if (tenants.error) return <ErrorState error={tenants.error} onRetry={tenants.refetch} />;
  return (
    <section aria-label="Situação agora">
      <KpiStrip>
        <Kpi
          label="Alertas disparados"
          value={triggered.error ? "—" : formatNumber(triggered.data?.totalItems)}
          emphasis={triggered.data?.totalItems ? "danger" : undefined}
          hint="Janelas acima do limiar agora"
          loading={triggered.isPending}
          link={{ to: "/alerts", search: { status: "Triggered" }, label: "Ver alertas disparados" }}
        />
        <Kpi
          label="Janelas abertas"
          value={open.error ? "—" : formatNumber(open.data?.totalItems)}
          hint="Acumulando sinais"
          loading={open.isPending}
          link={{ to: "/alerts", search: { status: "Open" }, label: "Ver janelas abertas" }}
        />
        <Kpi
          label="Eventos nas últimas 24 h"
          value={events.error ? "—" : formatNumber(events.data?.totalEvents)}
          trend={
            events.data && previous.data
              ? {
                  current: events.data.totalEvents ?? 0,
                  previous: previous.data.totalEvents ?? 0,
                  label: "vs. 24 h anteriores",
                }
              : undefined
          }
          loading={events.isPending}
          link={{ to: "/events", label: "Ver eventos detectados" }}
        />
        <Kpi
          label="Tenants ativos"
          value={formatNumber(count("Active"))}
          hint={others
            .flatMap(([status, one, many]) => {
              const n = count(status);
              return n ? [`${formatNumber(n)} ${n === 1 ? one : many}`] : [];
            })
            .join(" · ")}
          loading={tenants.isPending && count("Active") === undefined}
          link={{ to: "/tenants", search: { status: "Active" }, label: "Ver tenants ativos" }}
        />
      </KpiStrip>
    </section>
  );
}

function TriggeredAlerts() {
  const q = useAlertWindows({ status: "Triggered", page: 1, pageSize: 8 });
  const columns = useMemo<ColumnDef<AlertWindow, unknown>[]>(
    () => [
      {
        header: "Região",
        cell: ({ row }) => (
          <Link
            to="/alerts/$alertId"
            params={{ alertId: row.original.id }}
            className="font-medium hover:underline"
          >
            {row.original.region}
          </Link>
        ),
      },
      { header: "Risco", cell: ({ row }) => eventTypeLabel(row.original.riskType) },
      { header: "Nível", cell: ({ row }) => <StatusBadge value={row.original.escalationLevel} /> },
      {
        header: "Score",
        meta: { align: "right" },
        cell: ({ row }) => formatScore(row.original.finalRiskScore),
      },
      { header: "Tenant", cell: ({ row }) => <TenantName id={row.original.tenantId} /> },
      {
        header: "Disparada em",
        meta: { muted: true },
        cell: ({ row }) => <DateTime value={row.original.triggeredAt} />,
      },
    ],
    [],
  );
  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader className="pb-3">
        <div>
          <CardTitle>Alertas disparados</CardTitle>
          <CardDescription>
            {q.data && q.data.totalItems > q.data.items.length
              ? `Os ${q.data.items.length} mais recentes de ${formatNumber(q.data.totalItems)}.`
              : "Os mais recentes."}
          </CardDescription>
        </div>
        <Link to="/alerts" search={{ status: "Triggered" }} className={cardActionClass}>
          Ver todos <ArrowRight className="size-3" aria-hidden />
        </Link>
      </CardHeader>
      <DataTable
        embedded
        columns={columns}
        data={q.data}
        isLoading={q.isPending}
        error={q.error}
        onRetry={() => void q.refetch()}
        emptyMessage="Nenhum alerta disparado agora."
        rowKey={(w) => w.id}
        caption="Alertas disparados"
      />
    </Card>
  );
}

function EventsLast24h() {
  const range = useLast24h();
  const q = useEventStatistics(range.from, range.to);
  const byType = Object.entries(q.data?.totalByType ?? {}).map(([key, count]) => ({
    key: eventTypeLabel(key),
    count,
  }));
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Eventos por tipo · 24 h</CardTitle>
          <CardDescription>Detectados pela ingestão, todos os tenants.</CardDescription>
        </div>
        <Link to="/events" className={cardActionClass}>
          Ver eventos <ArrowRight className="size-3" aria-hidden />
        </Link>
      </CardHeader>
      <CardContent>
        {q.error ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.isPending ? (
          <Skeleton className="h-48 w-full" />
        ) : byType.length === 0 ? (
          <EmptyState message="Nenhum evento nas últimas 24 horas." />
        ) : (
          <>
            <CountBarChart
              data={byType}
              label="Eventos por tipo"
              keyLabel="Tipo"
              valueLabel="Eventos"
              categoryWidth={120}
            />
            <dl className="mt-4 grid grid-cols-3 gap-3 border-t pt-4 text-xs">
              {(
                [
                  ["Intensidade mínima", q.data?.minIntensity],
                  ["Média", q.data?.averageIntensity],
                  ["Máxima", q.data?.maxIntensity],
                ] as const
              ).map(([label, v]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums">{formatDecimal(v)}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function LatestEvents() {
  const q = useDetectedEvents(1, 10);
  const columns = useMemo<ColumnDef<DetectedEvent, unknown>[]>(
    () => [
      { header: "Coletado em", cell: ({ row }) => <DateTime value={row.original.collectedAt} /> },
      { header: "Tipo", cell: ({ row }) => eventTypeLabel(row.original.eventType) },
      {
        header: "Intensidade",
        meta: { align: "right" },
        cell: ({ row }) => formatDecimal(row.original.intensity),
      },
      { header: "Domínio", meta: { muted: true }, cell: ({ row }) => domainLabel(row.original.domain) },
      { header: "Tenant", cell: ({ row }) => <TenantName id={row.original.tenantId} /> },
    ],
    [],
  );
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div>
          <CardTitle>Últimos eventos detectados</CardTitle>
          <CardDescription>Os 10 mais recentes, de todos os tenants.</CardDescription>
        </div>
        <Link to="/events" className={cardActionClass}>
          Ver todos <ArrowRight className="size-3" aria-hidden />
        </Link>
      </CardHeader>
      <DataTable
        embedded
        columns={columns}
        data={q.data}
        isLoading={q.isPending}
        error={q.error}
        onRetry={() => void q.refetch()}
        emptyMessage="Nenhum evento detectado ainda."
        rowKey={(e) => e.eventId}
        caption="Últimos eventos detectados"
      />
    </Card>
  );
}

/** Uma chamada de cota por tenant ativo: carrega por último, no máximo 50 tenants e 4 chamadas por vez. */
function TenantsNearLimit() {
  const tenants = useAllTenants();
  const active = (tenants.data?.items ?? []).filter((t) => t.status === "Active");
  const tooMany = active.length > MAX_QUOTA_TENANTS;
  const quotas = useQuotas(
    active.map((t) => t.id),
    !!tenants.data && !tooMany,
  );
  const near = (quotas.data ?? [])
    .filter((q) => q.status === "SoftLimit" || q.status === "HardLimit")
    .sort((a, b) => b.events.percentage - a.events.percentage);
  const failed = quotas.data ? active.length - quotas.data.length : 0;

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Tenants perto do limite</CardTitle>
          <CardDescription>Cota do período atual dos tenants ativos em aviso ou em bloqueio.</CardDescription>
        </div>
        {quotas.dataUpdatedAt > 0 && (
          <p className="text-xs text-subtle-foreground">
            Cache de {LONG_STALE_TIME / 60_000} min ·{" "}
            {formatPercent(active.length ? ((quotas.data?.length ?? 0) / active.length) * 100 : 100)} lidos
          </p>
        )}
      </CardHeader>
      <CardContent>
        {tenants.error ? (
          <ErrorState error={tenants.error} onRetry={() => void tenants.refetch()} />
        ) : tooMany ? (
          <p className="text-sm text-muted-foreground">
            São {formatNumber(active.length)} tenants ativos, mais do que o bloco consulta de uma vez (
            {MAX_QUOTA_TENANTS}).{" "}
            <Link to="/tenants" search={{ status: "Active" }} className="text-primary hover:underline">
              Veja a cota de cada um na lista de tenants
            </Link>
            .
          </p>
        ) : quotas.error ? (
          <ErrorState error={quotas.error} onRetry={() => void quotas.refetch()} />
        ) : !quotas.data && (tenants.isPending || quotas.isPending) && active.length !== 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : near.length === 0 ? (
          <EmptyState message="Nenhum tenant ativo em limite de aviso ou de bloqueio." />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {near.map((q) => (
              <li key={q.tenantId} className="min-w-0 rounded-md border p-4">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <Link
                    to="/tenants/$tenantId"
                    params={{ tenantId: q.tenantId }}
                    search={{ tab: "quota" }}
                    className="min-w-0 truncate text-sm font-medium hover:underline"
                  >
                    <TenantName id={q.tenantId} link={false} />
                  </Link>
                  <StatusBadge value={q.status} />
                </div>
                <div className="space-y-3">
                  {(["events", "alerts", "apiRequests", "channels"] as const)
                    .filter((k) => q[k].status !== "WithinLimit")
                    .map((k) => (
                      <QuotaBar key={k} resource={k} quota={q[k]} compact />
                    ))}
                </div>
                <p className="mt-3 text-xs text-subtle-foreground">Período {q.period}</p>
              </li>
            ))}
          </ul>
        )}
        {failed > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Não foi possível ler a cota de {formatNumber(failed)} tenant(s); tente de novo mais tarde.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
