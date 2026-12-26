import { getRouteApi, Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { subDays } from "date-fns";
import { useMemo, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useDetectedEvents, useEventStatistics, type DetectedEvent } from "@/api/ingestion";
import { useTenantNames } from "@/api/tenantsBilling";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { PageHeader } from "@/components/PageHeader";
import { ShortId } from "@/components/ShortId";
import { Stat } from "@/components/Stat";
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
import { SERIES } from "@/components/charts";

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
      { header: "Tenant", cell: ({ row }) => <TenantName id={row.original.tenantId} /> },
      {
        header: "Domínio",
        cell: ({ row }) =>
          row.original.domain === "Climatic"
            ? "Climático"
            : row.original.domain === "Disaster"
              ? "Desastre"
              : row.original.domain,
      },
      { header: "Tipo", accessorKey: "eventType" },
      {
        header: "Intensidade",
        cell: ({ row }) => <span className="tabular-nums">{formatDecimal(row.original.intensity)}</span>,
      },
      {
        header: "Coordenadas",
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
          <fieldset className="flex flex-wrap items-end gap-3 rounded-lg border bg-surface p-3">
            <legend className="px-1 text-xs text-muted-foreground">Filtrando os itens desta página</legend>
            <Field label="Tipo" htmlFor="ev-type">
              <Select
                id="ev-type"
                value={search.type ?? ""}
                onChange={(e) => set({ type: e.target.value || undefined })}
              >
                <option value="">Todos</option>
                {[...new Set([...typesOnPage, ...(search.type ? [search.type] : [])])].map((t) => (
                  <option key={t} value={t}>
                    {t}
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
            <p className="pb-2 text-xs text-muted-foreground">
              O servidor não filtra eventos: estes filtros valem só para os itens já carregados.
            </p>
          </fieldset>
          {search.event && q.data && !selected && (
            <p role="note" className="rounded-md border bg-surface px-3 py-2 text-sm text-muted-foreground">
              O evento <code className="font-mono">{search.event}</code> não está nesta página. A ingestão não
              busca evento por id; navegue pelas páginas (ordem do mais recente) para encontrá-lo.
            </p>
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
        title={selected ? `${selected.eventType} · ${formatDecimal(selected.intensity)}` : "Evento"}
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
        <dd>{event.domain}</dd>
        <dt className="text-muted-foreground">Tipo</dt>
        <dd>{event.eventType}</dd>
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
        label={`Local do evento ${event.eventType}`}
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
  const byType = Object.entries(q.data?.totalByType ?? {})
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count);

  return (
    <Card className="h-fit">
      <CardHeader>
        <div>
          <CardTitle>Estatísticas do período</CardTitle>
          <CardDescription>Padrão: últimos 7 dias. Datas inclusivas.</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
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
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Eventos" value={formatNumber(q.data?.totalEvents)} loading={!q.data} />
              <Stat
                label="Intensidade média"
                value={formatDecimal(q.data?.averageIntensity)}
                loading={!q.data}
              />
              <Stat label="Mínima" value={formatDecimal(q.data?.minIntensity)} loading={!q.data} />
              <Stat label="Máxima" value={formatDecimal(q.data?.maxIntensity)} loading={!q.data} />
            </div>
            {q.data && byType.length === 0 && <EmptyState message="Nenhum evento no período." />}
            {byType.length > 0 && (
              <figure>
                <figcaption className="mb-1 text-xs font-medium text-muted-foreground">Por tipo</figcaption>
                <div
                  style={{ height: byType.length * 30 + 16 }}
                  role="img"
                  aria-label="Eventos por tipo no período"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={byType}
                      layout="vertical"
                      margin={{ top: 0, right: 44, bottom: 0, left: 0 }}
                    >
                      <XAxis type="number" hide allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="key"
                        width={96}
                        tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        formatter={(v) => formatNumber(Number(v))}
                        cursor={{ fill: "var(--color-muted)" }}
                        contentStyle={{
                          fontSize: 12,
                          borderRadius: 6,
                          border: "1px solid var(--color-border)",
                          background: "var(--color-surface)",
                          color: "var(--color-foreground)",
                        }}
                      />
                      <Bar
                        dataKey="count"
                        name="Eventos"
                        fill={SERIES[0]}
                        radius={[0, 4, 4, 0]}
                        maxBarSize={18}
                        label={{
                          position: "right",
                          fontSize: 11,
                          fill: "var(--color-foreground)",
                          formatter: (v: unknown) => formatNumber(Number(v)),
                        }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </figure>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
