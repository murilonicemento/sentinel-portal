import { getRouteApi, Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { subDays } from "date-fns";
import { useMemo, useState } from "react";
import { useDetectedEvents, useEventStatistics, type DetectedEvent } from "@/api/ingestion";
import { useTenantNames } from "@/api/tenantsBilling";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { FilterBar } from "@/components/FilterBar";
import { PageHeader } from "@/components/PageHeader";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { domainLabel, eventTypeLabel } from "@/lib/labels";
import { ShortId } from "@/components/ShortId";
import { TenantName } from "@/components/TenantName";
import { EmptyState, ErrorState, fieldErrors } from "@/components/states";
import { LazyMiniMap } from "@/components/map/LazyMiniMap";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { buttonVariants } from "@/components/ui/button";
import {
  formatCoordinate,
  formatDecimal,
  formatNumber,
  isoToLocalInput,
  localInputToIso,
} from "@/lib/format";
import { riskCell } from "@/lib/geo";
import { DEFAULT_PAGE_SIZE } from "@/routes/search";
import { CountBarChart } from "@/components/charts";

const route = getRouteApi("/app/events");

export function EventsPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const page = search.page ?? 1;
  const pageSize = search.pageSize ?? DEFAULT_PAGE_SIZE;
  const q = useDetectedEvents(page, pageSize);
  const tenants = useTenantNames();
  const set = (patch: Partial<typeof search>) => void navigate({ search: (prev) => ({ ...prev, ...patch }) });

  // Filtros só sobre a página carregada: o backend não filtra por tenant, tipo ou domínio.
  const pageFiltered = !!(search.type || search.domain || search.tenant);
  const data = useMemo(() => {
    if (!q.data || !pageFiltered) return q.data;
    const items = q.data.items.filter(
      (e) =>
        (!search.type || e.eventType === search.type) &&
        (!search.domain || e.domain === search.domain) &&
        (!search.tenant || e.tenantId === search.tenant),
    );
    return { ...q.data, items };
  }, [q.data, pageFiltered, search.type, search.domain, search.tenant]);
  const typesOnPage = useMemo(
    () => [...new Set((q.data?.items ?? []).map((e) => e.eventType))].sort(),
    [q.data],
  );
  const tenantsOnPage = useMemo(() => [...new Set((q.data?.items ?? []).map((e) => e.tenantId))], [q.data]);
  const selected = q.data?.items.find((e) => e.eventId === search.event);

  const columns = useMemo<ColumnDef<DetectedEvent, unknown>[]>(
    () => [
      { header: "Coletado em", cell: ({ row }) => <DateTime value={row.original.collectedAt} /> },
      {
        header: "Tipo",
        cell: ({ row }) => <span className="font-medium">{eventTypeLabel(row.original.eventType)}</span>,
      },
      {
        header: "Intensidade",
        meta: { align: "right" },
        cell: ({ row }) => formatDecimal(row.original.intensity),
      },
      { header: "Domínio", meta: { muted: true }, cell: ({ row }) => domainLabel(row.original.domain) },
      { header: "Tenant", cell: ({ row }) => <TenantName id={row.original.tenantId} /> },
      {
        header: "Coordenadas",
        meta: { muted: true },
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">
            {formatCoordinate(row.original.latitude)}, {formatCoordinate(row.original.longitude)}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader
        title="Eventos detectados"
        description="Todos os tenants, do mais recente para o mais antigo."
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-3">
          <FilterBar
            label="Filtrar os itens desta página"
            activeCount={[search.type, search.domain, search.tenant].filter(Boolean).length}
            onClear={() => set({ type: undefined, domain: undefined, tenant: undefined })}
            note="A ingestão não filtra eventos no servidor: estes filtros valem só para os itens da página carregada."
          >
            <Field label="Tipo" htmlFor="ev-type">
              <Select
                id="ev-type"
                value={search.type ?? ""}
                onChange={(e) => set({ type: e.target.value || undefined })}
              >
                <option value="">Todos</option>
                {[...new Set([...typesOnPage, ...(search.type ? [search.type] : [])])].map((t) => (
                  <option key={t} value={t}>
                    {eventTypeLabel(t)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Domínio" htmlFor="ev-domain">
              <Select
                id="ev-domain"
                value={search.domain ?? ""}
                onChange={(e) => set({ domain: (e.target.value || undefined) as typeof search.domain })}
              >
                <option value="">Todos</option>
                <option value="Climatic">Climático</option>
                <option value="Disaster">Desastre</option>
              </Select>
            </Field>
            <Field label="Tenant" htmlFor="ev-tenant">
              <Select
                id="ev-tenant"
                value={search.tenant ?? ""}
                onChange={(e) => set({ tenant: e.target.value || undefined })}
              >
                <option value="">Todos</option>
                {[...new Set([...tenantsOnPage, ...(search.tenant ? [search.tenant] : [])])].map((id) => (
                  <option key={id} value={id}>
                    {tenants.get(id)?.name ?? id.slice(0, 8)}
                  </option>
                ))}
              </Select>
            </Field>
          </FilterBar>
          {search.event && q.data && !selected && (
            <Notice role="note">
              O evento <code className="font-mono">{search.event}</code> não está nesta página. A ingestão não
              busca evento por id; navegue pelas páginas (ordem do mais recente) para encontrá-lo.
            </Notice>
          )}
          <DataTable
            columns={columns}
            data={data}
            isLoading={q.isPending}
            isFetching={q.isFetching}
            error={q.error}
            onRetry={() => void q.refetch()}
            emptyMessage={
              pageFiltered
                ? "Nenhum evento desta página corresponde aos filtros."
                : "Nenhum evento detectado ainda."
            }
            rowKey={(e) => e.eventId}
            caption="Eventos detectados"
            onRowClick={(e) => set({ event: e.eventId })}
            isRowSelected={(e) => e.eventId === search.event}
            pagination={{
              page,
              pageSize,
              onChange: (p, s) => set({ page: p, pageSize: s, event: undefined }),
            }}
          />
        </div>
        <EventStatistics
          from={search.statsFrom}
          to={search.statsTo}
          onChange={(statsFrom, statsTo) => set({ statsFrom, statsTo })}
        />
      </div>
      <Sheet
        open={!!selected}
        onOpenChange={(open) => !open && set({ event: undefined })}
        title={
          selected ? `${eventTypeLabel(selected.eventType)} · ${formatDecimal(selected.intensity)}` : "Evento"
        }
        description="Evento detectado"
      >
        {selected && <EventDetail event={selected} />}
      </Sheet>
    </>
  );
}

function EventDetail({ event }: { event: DetectedEvent }) {
  const cell = riskCell(event.latitude, event.longitude);
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Evento</dt>
        <dd>
          <ShortId id={event.eventId} />
        </dd>
        <dt className="text-muted-foreground">Coleta</dt>
        <dd>
          <ShortId id={event.collectionId} />
        </dd>
        <dt className="text-muted-foreground">Tenant</dt>
        <dd>
          <TenantName id={event.tenantId} />
        </dd>
        <dt className="text-muted-foreground">Domínio</dt>
        <dd>{domainLabel(event.domain)}</dd>
        <dt className="text-muted-foreground">Tipo</dt>
        <dd>{eventTypeLabel(event.eventType)}</dd>
        <dt className="text-muted-foreground">Intensidade</dt>
        <dd className="tabular-nums">{formatDecimal(event.intensity)}</dd>
        <dt className="text-muted-foreground">Coletado em</dt>
        <dd>
          <DateTime value={event.collectedAt} seconds />
        </dd>
        <dt className="text-muted-foreground">Coordenadas</dt>
        <dd className="font-mono text-xs">
          {event.latitude}, {event.longitude}
        </dd>
      </dl>
      <LazyMiniMap
        point={{ latitude: event.latitude, longitude: event.longitude }}
        label={`Local do evento ${eventTypeLabel(event.eventType)}`}
      />
      <Link
        to="/risk-evaluations"
        search={{ lat: cell.latitude, lon: cell.longitude }}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        Avaliações desta célula ({cell.latitude}, {cell.longitude})
      </Link>
    </div>
  );
}

function EventStatistics({
  from,
  to,
  onChange,
}: {
  from?: string;
  to?: string;
  onChange: (from?: string, to?: string) => void;
}) {
  const [defaults] = useState(() => {
    const now = new Date();
    return { from: subDays(now, 7).toISOString(), to: now.toISOString() };
  });
  const initialDate = from ?? defaults.from;
  const endDate = to ?? defaults.to;
  const invalid = initialDate > endDate;
  const q = useEventStatistics(invalid ? undefined : initialDate, invalid ? undefined : endDate);
  const byType = Object.entries(q.data?.totalByType ?? {}).map(([key, count]) => ({
    key: eventTypeLabel(key),
    count,
  }));

  return (
    <Card className="h-fit">
      <CardHeader>
        <div>
          <CardTitle>Estatísticas do período</CardTitle>
          <CardDescription>Padrão: últimos 7 dias. Datas inclusivas.</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          <Field label="De" htmlFor="st-from" error={fieldErrors(q.error, "initialDate")}>
            <Input
              id="st-from"
              type="datetime-local"
              value={isoToLocalInput(initialDate)}
              onChange={(e) => onChange(localInputToIso(e.target.value), to)}
            />
          </Field>
          <Field
            label="Até"
            htmlFor="st-to"
            error={invalid ? ["A data final deve ser depois da inicial."] : fieldErrors(q.error, "endDate")}
          >
            <Input
              id="st-to"
              type="datetime-local"
              aria-invalid={invalid || undefined}
              value={isoToLocalInput(endDate)}
              onChange={(e) => onChange(from, localInputToIso(e.target.value))}
            />
          </Field>
        </div>
        {invalid ? null : q.error && !q.data ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <>
            <dl className="grid grid-cols-2 overflow-hidden rounded-md border [&>div]:-mr-px [&>div]:-mb-px [&>div]:border-r [&>div]:border-b [&>div]:p-3">
              {(
                [
                  ["Eventos", formatNumber(q.data?.totalEvents)],
                  ["Intensidade média", formatDecimal(q.data?.averageIntensity)],
                  ["Mínima", formatDecimal(q.data?.minIntensity)],
                  ["Máxima", formatDecimal(q.data?.maxIntensity)],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 text-lg font-semibold tabular-nums">
                    {q.data ? value : <Skeleton className="mt-1 h-5 w-14" />}
                  </dd>
                </div>
              ))}
            </dl>
            {q.data && byType.length === 0 && <EmptyState message="Nenhum evento no período." />}
            {byType.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">Por tipo</p>
                <CountBarChart
                  data={byType}
                  label="Eventos por tipo no período"
                  keyLabel="Tipo"
                  valueLabel="Eventos"
                  categoryWidth={120}
                />
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
