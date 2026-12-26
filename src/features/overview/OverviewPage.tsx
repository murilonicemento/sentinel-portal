import { Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { subHours } from "date-fns";
import { useMemo, useState } from "react";
import { useAlertWindows, type AlertWindow } from "@/api/alerts";
import { useDetectedEvents, useEventStatistics, type DetectedEvent } from "@/api/ingestion";
import { MAX_QUOTA_TENANTS, useAllTenants, useQuotas, useTenantCountsByStatus } from "@/api/tenantsBilling";
import { LONG_STALE_TIME } from "@/api/queryClient";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { PageHeader } from "@/components/PageHeader";
import { Stat } from "@/components/Stat";
import { StatusBadge } from "@/components/StatusBadge";
import { TenantName } from "@/components/TenantName";
import { EmptyState, ErrorState } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDecimal, formatNumber, formatPercent, formatScore } from "@/lib/format";
import { QuotaBar } from "@/features/tenants/QuotaBar";

export function OverviewPage() {
  return (
    <>
      <PageHeader title="Visão geral" description="O estado da plataforma, de todos os tenants." />
      <div className="space-y-6">
        <TenantCounts />
        <div className="grid gap-6 xl:grid-cols-2">
          <TriggeredAlerts />
          <EventsLast24h />
        </div>
        <LatestEvents />
        <TenantsNearLimit />
      </div>
    </>
  );
}

function TenantCounts() {
  const { counts, isPending, error, refetch } = useTenantCountsByStatus();
  const open = useAlertWindows({ status: "Open", page: 1, pageSize: 1 });
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {counts.map(({ status, count }) => (
        <Link
          key={status}
          to="/tenants"
          search={{ status }}
          className="rounded-lg transition-shadow hover:shadow-sm"
        >
          <Stat
            label={`Tenants · ${{ Active: "ativos", Suspended: "suspensos", Canceled: "cancelados", Pending: "pendentes" }[status]}`}
            value={formatNumber(count)}
            loading={isPending && count === undefined}
          />
        </Link>
      ))}
      <Link to="/alerts" search={{ status: "Open" }} className="rounded-lg transition-shadow hover:shadow-sm">
        <Stat
          label="Janelas de alerta abertas"
          value={open.error ? "—" : formatNumber(open.data?.totalItems)}
          loading={open.isPending}
        />
      </Link>
    </div>
  );
}

function TriggeredAlerts() {
  const q = useAlertWindows({ status: "Triggered", page: 1, pageSize: 10 });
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
      { header: "Risco", accessorKey: "riskType" },
      { header: "Tenant", cell: ({ row }) => <TenantName id={row.original.tenantId} /> },
      { header: "Escalonamento", cell: ({ row }) => <StatusBadge value={row.original.escalationLevel} /> },
      {
        header: "Score",
        cell: ({ row }) => <span className="tabular-nums">{formatScore(row.original.finalRiskScore)}</span>,
      },
      { header: "Disparada em", cell: ({ row }) => <DateTime value={row.original.triggeredAt} /> },
    ],
    [],
  );
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Alertas disparados agora</CardTitle>
          <CardDescription>
            {q.data
              ? `${formatNumber(q.data.totalItems)} no total; os 10 mais recentes.`
              : "Os 10 mais recentes."}
          </CardDescription>
        </div>
        <Link to="/alerts" search={{ status: "Triggered" }} className="text-xs text-primary hover:underline">
          Ver todos
        </Link>
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={q.data}
          isLoading={q.isPending}
          error={q.error}
          onRetry={() => void q.refetch()}
          emptyMessage="Nenhum alerta disparado agora."
          rowKey={(w) => w.id}
          caption="Alertas disparados"
        />
      </CardContent>
    </Card>
  );
}

function EventsLast24h() {
  // Janela fixada na montagem: a chave da consulta não muda a cada render.
  const [range] = useState(() => {
    const now = new Date();
    return { from: subHours(now, 24).toISOString(), to: now.toISOString() };
  });
  const q = useEventStatistics(range.from, range.to);
  const byType = Object.entries(q.data?.totalByType ?? {}).sort((a, b) => b[1] - a[1]);
  const max = byType[0]?.[1] ?? 0;
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Eventos detectados nas últimas 24 h</CardTitle>
          <CardDescription>Todos os tenants.</CardDescription>
        </div>
        <Link to="/events" className="text-xs text-primary hover:underline">
          Ver eventos
        </Link>
      </CardHeader>
      <CardContent>
        {q.error ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Eventos" value={formatNumber(q.data?.totalEvents)} loading={q.isPending} />
              <Stat
                label="Intensidade mínima"
                value={formatDecimal(q.data?.minIntensity)}
                loading={q.isPending}
              />
              <Stat
                label="Intensidade média"
                value={formatDecimal(q.data?.averageIntensity)}
                loading={q.isPending}
              />
              <Stat
                label="Intensidade máxima"
                value={formatDecimal(q.data?.maxIntensity)}
                loading={q.isPending}
              />
            </div>
            {q.data && byType.length === 0 && <EmptyState message="Nenhum evento nas últimas 24 horas." />}
            {byType.length > 0 && (
              <ul className="mt-4 space-y-2" aria-label="Eventos por tipo">
                {byType.map(([type, count]) => (
                  <li key={type} className="grid grid-cols-[8rem_1fr_4rem] items-center gap-3 text-sm">
                    <span className="truncate">{type}</span>
                    <span className="h-2 rounded-full bg-muted">
                      <span
                        className="block h-2 rounded-full bg-series-1"
                        style={{ width: `${max ? Math.max((count / max) * 100, 2) : 0}%` }}
                      />
                    </span>
                    <span className="text-right tabular-nums">{formatNumber(count)}</span>
                  </li>
                ))}
              </ul>
            )}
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
      { header: "Tenant", cell: ({ row }) => <TenantName id={row.original.tenantId} /> },
      { header: "Domínio", accessorKey: "domain" },
      { header: "Tipo", accessorKey: "eventType" },
      {
        header: "Intensidade",
        cell: ({ row }) => <span className="tabular-nums">{formatDecimal(row.original.intensity)}</span>,
      },
    ],
    [],
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>Últimos eventos</CardTitle>
        <Link to="/events" className="text-xs text-primary hover:underline">
          Ver todos
        </Link>
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={q.data}
          isLoading={q.isPending}
          error={q.error}
          onRetry={() => void q.refetch()}
          emptyMessage="Nenhum evento detectado ainda."
          rowKey={(e) => e.eventId}
          caption="Últimos eventos detectados"
        />
      </CardContent>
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
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : near.length === 0 ? (
          <EmptyState message="Nenhum tenant ativo em limite de aviso ou de bloqueio." />
        ) : (
          <ul className="divide-y">
            {near.map((q) => (
              <li key={q.tenantId} className="grid gap-3 py-3 md:grid-cols-[14rem_1fr]">
                <div className="flex flex-col gap-1">
                  <Link
                    to="/tenants/$tenantId"
                    params={{ tenantId: q.tenantId }}
                    search={{ tab: "quota" }}
                    className="font-medium hover:underline"
                  >
                    <TenantName id={q.tenantId} link={false} />
                  </Link>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <StatusBadge value={q.status} /> {q.period}
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(["events", "alerts", "apiRequests", "channels"] as const)
                    .filter((k) => q[k].status !== "WithinLimit")
                    .map((k) => (
                      <QuotaBar key={k} resource={k} quota={q[k]} compact />
                    ))}
                </div>
              </li>
            ))}
          </ul>
        )}
        {failed > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Não foi possível ler a cota de {formatNumber(failed)} tenant(s); tente de novo mais tarde.
          </p>
        )}
        {quotas.dataUpdatedAt > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Cotas em cache por {LONG_STALE_TIME / 60_000} minutos ·{" "}
            {formatPercent(active.length ? ((quotas.data?.length ?? 0) / active.length) * 100 : 100)} dos
            tenants ativos lidos.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
