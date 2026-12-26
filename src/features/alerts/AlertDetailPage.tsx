import { getRouteApi, Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { useAlertWindow, type AlertWindow, type Signal } from "@/api/alerts";
import { useAllRegions, useRegionByCode } from "@/api/riskCatalog";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageHeader } from "@/components/PageHeader";
import { eventTypeLabel } from "@/lib/labels";
import { ShortId } from "@/components/ShortId";
import { StatusBadge } from "@/components/StatusBadge";
import { TenantName } from "@/components/TenantName";
import { EmptyState, ErrorState } from "@/components/states";
import { LazyMiniMap, regionRing } from "@/components/map/LazyMiniMap";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatNumber, formatScore } from "@/lib/format";
import { alertNotificationEventId, escalationNumber } from "@/lib/notifications";
import { DeliveryAttemptsTable } from "@/features/notifications/DeliveryAttemptsTable";
import { toPaged } from "@/api/client";

const route = getRouteApi("/app/alerts/$alertId");

const SOURCE_LABELS: Record<string, string> = {
  Sensor: "Sensor",
  Satellite: "Satélite",
  MachineLearning: "Aprendizado de máquina",
  ExternalApi: "API externa",
};

const signalColumns: ColumnDef<Signal, unknown>[] = [
  { header: "Horário", cell: ({ row }) => <DateTime value={row.original.timestamp} seconds /> },
  { header: "Fonte", cell: ({ row }) => SOURCE_LABELS[row.original.source] ?? row.original.source },
  { header: "Tipo de risco", cell: ({ row }) => eventTypeLabel(row.original.riskType) },
  {
    header: "Score",
    meta: { align: "right" },
    cell: ({ row }) => formatScore(row.original.riskScore),
  },
  {
    header: "Evento detectado",
    cell: ({ row }) =>
      row.original.eventId ? (
        <span className="inline-flex items-center gap-2">
          <ShortId id={row.original.eventId} />
          <Link
            to="/events"
            search={{ event: row.original.eventId }}
            className="text-xs text-primary hover:underline"
          >
            ver em eventos
          </Link>
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
];

export function AlertDetailPage() {
  const { alertId } = route.useParams();
  const q = useAlertWindow(alertId);
  useAllRegions();
  const regions = useRegionByCode();

  const back = <Breadcrumbs current="Janela de alerta" />;
  if (q.error) {
    return (
      <>
        {back}
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </>
    );
  }
  if (!q.data) {
    return (
      <>
        {back}
        <Skeleton className="mb-6 h-8 w-80" />
        <Skeleton className="h-64 w-full" />
      </>
    );
  }
  const w = q.data;
  const region = regions.get(w.region);
  const ring = region ? regionRing(region) : undefined;
  const level = escalationNumber(w.escalationLevel);
  const signals = [...(w.signals ?? [])].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  return (
    <>
      <PageHeader
        title={`${eventTypeLabel(w.riskType)} · ${w.region}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge value={w.status} />
            <StatusBadge value={w.escalationLevel} />
            Janela <ShortId id={w.id} /> · <TenantName id={w.tenantId} />
          </span>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_28rem]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Linha do tempo</CardTitle>
            </CardHeader>
            <CardContent>
              <Timeline window={w} />
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-xs text-muted-foreground">Limiar</dt>
                  <dd className="tabular-nums">{formatScore(w.threshold)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Score final</dt>
                  <dd className="tabular-nums">{formatScore(w.finalRiskScore)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Sinais</dt>
                  <dd className="tabular-nums">{formatNumber(w.signalCount)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">Tenant</dt>
                  <dd className="[&>*]:max-w-full">
                    <TenantName id={w.tenantId} />
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
          <Card className="overflow-hidden">
            <CardHeader>
              <div>
                <CardTitle>Sinais</CardTitle>
                <CardDescription>Eventos que somaram score nesta janela.</CardDescription>
              </div>
            </CardHeader>
            <DataTable
              embedded
              columns={signalColumns}
              data={toPaged({ items: signals, totalItems: signals.length, totalPages: 1 })}
              emptyMessage="A janela não recebeu sinais."
              rowKey={(s, i) => `${s.eventId}-${i}`}
              caption="Sinais da janela"
            />
          </Card>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Entregas</CardTitle>
                <CardDescription>Uma notificação por nível de escalonamento disparado.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {level === 0 ? (
                <EmptyState message="A janela ainda não disparou: não há notificações." />
              ) : (
                Array.from({ length: level }, (_, i) => i + 1).map((n) => {
                  const eventId = alertNotificationEventId(w.id, n);
                  return (
                    <section key={n} aria-labelledby={`lvl-${n}`}>
                      <h3
                        id={`lvl-${n}`}
                        className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium"
                      >
                        <StatusBadge value={`Level${n}`} />
                        <code className="font-mono text-xs text-muted-foreground">{eventId}</code>
                      </h3>
                      <DeliveryAttemptsTable
                        eventId={eventId}
                        showTenant={false}
                        emptyMessage="Nenhuma tentativa de entrega neste nível."
                      />
                    </section>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
        <Card className="h-fit">
          <CardHeader>
            <div>
              <CardTitle>Região {w.region}</CardTitle>
              <CardDescription>{region?.description ?? "Limites do catálogo de risco."}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {ring || region ? (
              <LazyMiniMap
                polygon={ring}
                point={
                  !ring && region?.centerLatitude != null && region.centerLongitude != null
                    ? { latitude: region.centerLatitude, longitude: region.centerLongitude }
                    : undefined
                }
                label={`Região ${w.region}`}
                height={320}
              />
            ) : (
              <EmptyState message="Região não encontrada no catálogo." />
            )}
            {region && (
              <Link
                to="/map"
                search={{ region: region.regionCode }}
                className="mt-3 inline-block text-xs text-primary hover:underline"
              >
                Abrir no mapa
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Timeline({ window: w }: { window: AlertWindow }) {
  const now = new Date().toISOString();
  const steps: { label: string; at: string | null | undefined; note?: string; future?: boolean }[] = [
    { label: "Aberta", at: w.openedAt },
    { label: "Disparada", at: w.triggeredAt },
    // A API não informa quando escalonou: mostramos só o nível atual.
    { label: "Escalonada", at: null, note: w.escalationLevel ?? undefined },
    { label: "Confirmada", at: w.confirmedAt },
    {
      label: w.expiresAt && w.expiresAt < now ? "Expirou" : "Expira",
      at: w.expiresAt,
      future: !!w.expiresAt && w.expiresAt > now,
    },
  ];
  return (
    <ol className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-5">
      {steps.map((s) => (
        <li
          key={s.label}
          className="relative border-t-2 pt-2 text-sm"
          style={{
            borderColor: (s.at && !s.future) || s.note ? "var(--color-primary)" : "var(--color-border)",
          }}
        >
          <p className={cn("font-medium", !s.at && !s.note && "text-muted-foreground")}>{s.label}</p>
          <p className="text-xs text-muted-foreground">
            {s.note ? <StatusBadge value={s.note} /> : s.at ? <DateTime value={s.at} /> : "—"}
          </p>
        </li>
      ))}
    </ol>
  );
}
