import { Search } from "lucide-react";
import { getRouteApi, Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo, useState, type FormEvent } from "react";
import {
  RISK_LEVELS,
  SEVERITY_LEVELS,
  useAllEventTypes,
  useEventTypes,
  useIdfCurve,
  useRegions,
  useRiskMatrix,
  useSeverityCriteria,
  type EventType,
  type Region,
  type SeverityCriterion,
} from "@/api/riskCatalog";
import { DataTable } from "@/components/DataTable";
import { FilterBar } from "@/components/FilterBar";
import { eventTypeLabel } from "@/lib/labels";
import { PageHeader } from "@/components/PageHeader";
import { ShortId } from "@/components/ShortId";
import { StatusBadge, statusLabel } from "@/components/StatusBadge";
import { EmptyState, ErrorState, fieldErrors } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCoordinate, formatDecimal, formatNumber } from "@/lib/format";
import { DEFAULT_PAGE_SIZE } from "@/routes/search";

const route = getRouteApi("/app/risk-catalog");
type Search = ReturnType<typeof route.useSearch>;
type Tab = NonNullable<Search["tab"]>;

function useCatalogSearch() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const set = (patch: Partial<Search>) =>
    void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }) });
  return { search, set, page: search.page ?? 1, pageSize: search.pageSize ?? DEFAULT_PAGE_SIZE };
}

export function RiskCatalogPage() {
  const { search } = useCatalogSearch();
  const navigate = route.useNavigate();
  const tab: Tab = search.tab ?? "event-types";
  return (
    <>
      <PageHeader
        title="Catálogo de risco"
        description="Sem versão escolhida, vale a versão publicada mais recente."
      />
      <Tabs value={tab} onValueChange={(v) => void navigate({ search: { tab: v as Tab } })}>
        <TabsList>
          <TabsTrigger value="event-types">Tipos de evento</TabsTrigger>
          <TabsTrigger value="severity">Critérios de severidade</TabsTrigger>
          <TabsTrigger value="matrix">Matriz de risco</TabsTrigger>
          <TabsTrigger value="idf">Curvas IDF</TabsTrigger>
          <TabsTrigger value="regions">Regiões</TabsTrigger>
        </TabsList>
        <TabsContent value="event-types">{tab === "event-types" && <EventTypesTab />}</TabsContent>
        <TabsContent value="severity">{tab === "severity" && <SeverityTab />}</TabsContent>
        <TabsContent value="matrix">{tab === "matrix" && <MatrixTab />}</TabsContent>
        <TabsContent value="idf">{tab === "idf" && <IdfTab />}</TabsContent>
        <TabsContent value="regions">{tab === "regions" && <RegionsTab />}</TabsContent>
      </Tabs>
    </>
  );
}

function VersionInput({
  value,
  onChange,
  error,
}: {
  value?: number;
  onChange: (v?: number) => void;
  error?: string[];
}) {
  return (
    <Field label="Versão" htmlFor="cat-version" error={error}>
      <Input
        id="cat-version"
        type="number"
        min={1}
        step={1}
        placeholder="mais recente"
        value={value ?? ""}
        onChange={(e) => {
          const n = Number(e.target.value);
          onChange(e.target.value && Number.isInteger(n) && n >= 1 ? n : undefined);
        }}
        className="w-36"
      />
    </Field>
  );
}

const eventTypeColumns: ColumnDef<EventType, unknown>[] = [
  { header: "Código", cell: ({ row }) => <code className="font-mono text-xs">{row.original.code}</code> },
  { header: "Nome", cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
  { header: "Id", cell: ({ row }) => <ShortId id={row.original.id} /> },
];

function EventTypesTab() {
  const { search, set, page, pageSize } = useCatalogSearch();
  const isActive = search.active === undefined ? undefined : search.active === "true";
  const q = useEventTypes(page, pageSize, isActive);
  return (
    <div className="space-y-4">
      <FilterBar activeCount={search.active ? 1 : 0} onClear={() => set({ active: undefined })}>
        <Field label="Situação" htmlFor="et-active">
          <Select
            id="et-active"
            className="w-44"
            value={search.active ?? ""}
            onChange={(e) => set({ active: (e.target.value || undefined) as Search["active"] })}
          >
            <option value="">Todos</option>
            <option value="true">Ativos</option>
            <option value="false">Inativos</option>
          </Select>
        </Field>
      </FilterBar>
      <DataTable
        columns={eventTypeColumns}
        data={q.data}
        isLoading={q.isPending}
        isFetching={q.isFetching}
        error={q.error}
        onRetry={() => void q.refetch()}
        emptyMessage="Nenhum tipo de evento."
        rowKey={(t, i) => t.id ?? t.code ?? String(i)}
        caption="Tipos de evento"
        pagination={{ page, pageSize, onChange: (p, s) => set({ page: p, pageSize: s }) }}
      />
    </div>
  );
}

const criteriaColumns: ColumnDef<SeverityCriterion, unknown>[] = [
  {
    header: "Tipo de evento",
    cell: ({ row }) => (
      <span className="inline-flex items-baseline gap-1.5">
        {eventTypeLabel(row.original.eventTypeCode)}
        <code className="font-mono text-xs text-muted-foreground">{row.original.eventTypeCode}</code>
      </span>
    ),
  },
  { header: "Severidade", cell: ({ row }) => <StatusBadge value={row.original.severityLevel} /> },
  {
    header: "Mínimo",
    meta: { align: "right" },
    cell: ({ row }) => formatDecimal(row.original.minValue),
  },
  {
    header: "Máximo",
    meta: { align: "right" },
    cell: ({ row }) => formatDecimal(row.original.maxValue),
  },
  { header: "Unidade", accessorKey: "unit" },
  { header: "Versão", cell: ({ row }) => `v${row.original.version}` },
];

function EventTypeSelect({
  value,
  onChange,
  required,
}: {
  value?: string;
  onChange: (v?: string) => void;
  required?: boolean;
}) {
  const types = useAllEventTypes();
  return (
    <Field label="Tipo de evento" htmlFor="cat-type">
      <Select
        id="cat-type"
        value={value ?? ""}
        required={required}
        onChange={(e) => onChange(e.target.value || undefined)}
      >
        <option value="">{required ? "Escolha…" : "Todos"}</option>
        {(types.data?.items ?? []).map((t) => (
          <option key={t.id} value={t.code}>
            {t.name} ({t.code})
          </option>
        ))}
      </Select>
    </Field>
  );
}

function SeverityTab() {
  const { search, set, page, pageSize } = useCatalogSearch();
  const q = useSeverityCriteria({ eventTypeCode: search.code, version: search.version, page, pageSize });
  return (
    <div className="space-y-4">
      <FilterBar
        activeCount={(search.code ? 1 : 0) + (search.version ? 1 : 0)}
        onClear={() => set({ code: undefined, version: undefined })}
      >
        <EventTypeSelect value={search.code} onChange={(code) => set({ code })} />
        <VersionInput
          value={search.version}
          onChange={(version) => set({ version })}
          error={fieldErrors(q.error, "version")}
        />
      </FilterBar>
      <DataTable
        columns={criteriaColumns}
        data={q.data}
        isLoading={q.isPending}
        isFetching={q.isFetching}
        error={q.error}
        onRetry={() => void q.refetch()}
        emptyMessage="Nenhum critério de severidade com esses filtros."
        rowKey={(c, i) => `${c.eventTypeCode}-${c.severityLevel}-${c.version}-${i}`}
        caption="Critérios de severidade"
        pagination={{ page, pageSize, onChange: (p, s) => set({ page: p, pageSize: s }) }}
      />
    </div>
  );
}

const riskCellClass: Record<string, string> = {
  Low: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  Medium: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  High: "bg-orange-200 text-orange-950 dark:bg-orange-900/70 dark:text-orange-100",
  Critical: "bg-red-200 text-red-950 dark:bg-red-900/70 dark:text-red-100",
};

function MatrixTab() {
  const { search, set } = useCatalogSearch();
  const q = useRiskMatrix(search.version);
  const types = useAllEventTypes();
  const names = useMemo(() => new Map((types.data?.items ?? []).map((t) => [t.code, t.name])), [types.data]);
  const grid = useMemo(() => {
    const m = new Map<string, Map<string, { riskLevel: string; version: number }>>();
    for (const e of q.data?.items ?? []) {
      if (!m.has(e.eventTypeCode)) m.set(e.eventTypeCode, new Map());
      m.get(e.eventTypeCode)!.set(e.severityLevel, { riskLevel: e.riskLevel, version: e.version });
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [q.data]);
  const versions = [...new Set((q.data?.items ?? []).map((e) => e.version))].sort((a, b) => a - b);

  return (
    <div className="space-y-4">
      <FilterBar activeCount={search.version ? 1 : 0} onClear={() => set({ version: undefined })}>
        <VersionInput
          value={search.version}
          onChange={(version) => set({ version })}
          error={fieldErrors(q.error, "version")}
        />
        <ul className="flex flex-wrap gap-2 pb-2 text-xs sm:ml-auto" aria-label="Legenda">
          {RISK_LEVELS.map((l) => (
            <li key={l}>
              <StatusBadge value={l} />
            </li>
          ))}
        </ul>
      </FilterBar>
      {q.error && !q.data ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <Skeleton className="h-48 w-full" />
      ) : grid.length === 0 ? (
        <EmptyState message="Nenhuma entrada na matriz de risco nesta versão." />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0.5 text-sm">
              <caption className="mb-2 text-left text-xs text-muted-foreground">
                Tipo de evento × severidade → nível de risco
                {versions.length > 0 && ` · versão ${versions.map((v) => `v${v}`).join(", ")}`}
                {q.data.truncated && " · matriz incompleta (muitas entradas)"}
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="px-2 py-1 text-left text-xs font-medium text-muted-foreground">
                    Tipo de evento
                  </th>
                  {SEVERITY_LEVELS.map((s) => (
                    <th
                      key={s}
                      scope="col"
                      className="px-2 py-1 text-center text-xs font-medium text-muted-foreground"
                    >
                      {statusLabel(s)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.map(([code, row]) => (
                  <tr key={code}>
                    <th scope="row" className="px-2 py-1 text-left font-normal">
                      {names.get(code) ?? code} <code className="text-xs text-muted-foreground">{code}</code>
                    </th>
                    {SEVERITY_LEVELS.map((s) => {
                      const cell = row.get(s);
                      return (
                        <td
                          key={s}
                          className={`rounded px-2 py-2 text-center text-xs font-medium ${cell ? (riskCellClass[cell.riskLevel] ?? "bg-muted") : "bg-muted/50 text-muted-foreground"}`}
                        >
                          {cell ? statusLabel(cell.riskLevel) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function IdfTab() {
  const { search, set } = useCatalogSearch();
  const [code, setCode] = useState(search.code);
  const [years, setYears] = useState(search.years?.toString() ?? "");
  const query =
    search.code && search.years ? { eventTypeCode: search.code, returnPeriodYears: search.years } : null;
  const q = useIdfCurve(query);

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(years);
    if (!code || !Number.isInteger(n) || n < 1) return;
    set({ code, years: n });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit}>
        <FilterBar label="Consulta da curva IDF">
          <EventTypeSelect value={code} onChange={setCode} required />
          <Field
            label="Período de retorno (anos)"
            htmlFor="idf-years"
            error={fieldErrors(q.error, "returnPeriodYears")}
          >
            <Input
              id="idf-years"
              type="number"
              min={1}
              step={1}
              required
              value={years}
              onChange={(e) => setYears(e.target.value)}
              className="w-40"
            />
          </Field>
          <Button type="submit" className="mb-px">
            <Search aria-hidden /> Consultar
          </Button>
        </FilterBar>
      </form>
      {!query ? (
        <EmptyState message="Escolha o tipo de evento e o período de retorno para ver a intensidade da curva." />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <Skeleton className="h-24 w-full max-w-lg" />
      ) : (
        <Card className="max-w-lg">
          <CardContent>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Duração</dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {formatNumber(q.data.durationMinutes)} min
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Intensidade</dt>
                <dd className="text-lg font-semibold tabular-nums">{formatDecimal(q.data.intensity)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Período de retorno</dt>
                <dd className="tabular-nums">{formatNumber(q.data.returnPeriodYears)} anos</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Versão</dt>
                <dd>v{q.data.version}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

const regionColumns: ColumnDef<Region, unknown>[] = [
  {
    header: "Código",
    cell: ({ row }) => <code className="font-mono text-xs">{row.original.regionCode}</code>,
  },
  { header: "Descrição", cell: ({ row }) => row.original.description ?? "—" },
  {
    header: "Fator de ajuste",
    meta: { align: "right" },
    cell: ({ row }) => formatDecimal(row.original.adjustmentFactor),
  },
  {
    header: "Centro",
    cell: ({ row }) => (
      <span className="font-mono text-xs">
        {formatCoordinate(row.original.centerLatitude)}, {formatCoordinate(row.original.centerLongitude)}
      </span>
    ),
  },
  {
    header: "Raio",
    cell: ({ row }) =>
      row.original.coverageRadiusKm != null ? `${formatDecimal(row.original.coverageRadiusKm)} km` : "—",
  },
  {
    header: "Limites",
    cell: ({ row }) => `${formatNumber(row.original.regionBounds?.coordinates?.length ?? 0)} pontos`,
  },
  {
    header: "",
    id: "map",
    cell: ({ row }) => (
      <Link
        to="/map"
        search={{ region: row.original.regionCode }}
        className="text-xs text-primary hover:underline"
      >
        Ver no mapa
      </Link>
    ),
  },
];

function RegionsTab() {
  const { set, page, pageSize } = useCatalogSearch();
  const q = useRegions(page, pageSize);
  return (
    <DataTable
      columns={regionColumns}
      data={q.data}
      isLoading={q.isPending}
      isFetching={q.isFetching}
      error={q.error}
      onRetry={() => void q.refetch()}
      emptyMessage="Nenhuma região cadastrada."
      rowKey={(r) => r.regionId}
      caption="Regiões"
      pagination={{ page, pageSize, onChange: (p, s) => set({ page: p, pageSize: s }) }}
    />
  );
}
