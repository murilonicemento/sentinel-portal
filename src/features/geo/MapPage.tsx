import { getRouteApi } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { lazy, Suspense, useMemo, useState } from "react";
import { useTriggeredWindows } from "@/api/alerts";
import { useGeoSearch, type GeoSearch, type GeospatialEvent } from "@/api/geospatial";
import { useAllRegions } from "@/api/riskCatalog";
import { useEvaluations } from "@/api/riskEvaluation";
import { useAllTenants } from "@/api/tenantsBilling";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { JsonView } from "@/components/JsonView";
import { PageHeader } from "@/components/PageHeader";
import { ShortId } from "@/components/ShortId";
import { TenantName } from "@/components/TenantName";
import { ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatCoordinate, formatNumber } from "@/lib/format";
import { riskCell, type LatLon } from "@/lib/geo";
import { evaluationColumns } from "@/features/risk/RiskEvaluationsPage";
import { REGION_RAMP, type DrawMode } from "./mapShared";

const MapView = lazy(() => import("./MapView"));
const route = getRouteApi("/app/map");

const resultColumns: ColumnDef<GeospatialEvent, unknown>[] = [
  { header: "Horário", cell: ({ row }) => <DateTime value={row.original.timestamp} /> },
  {
    header: "Operação",
    cell: ({ row }) => <code className="font-mono text-xs">{row.original.operationType}</code>,
  },
  { header: "Tenant", cell: ({ row }) => <TenantName id={row.original.tenantId} /> },
  {
    header: "Ponto",
    cell: ({ row }) => (
      <span className="font-mono text-xs">
        {formatCoordinate(row.original.mainPoint?.latitude)},{" "}
        {formatCoordinate(row.original.mainPoint?.longitude)}
      </span>
    ),
  },
];

const MODES: { value: DrawMode; label: string; hint: string }[] = [
  {
    value: "inspect",
    label: "Avaliações",
    hint: "Clique num ponto para ver as avaliações de risco da célula.",
  },
  { value: "radius", label: "Raio", hint: "Clique para marcar o centro e informe o raio." },
  { value: "polygon", label: "Polígono", hint: "Clique para adicionar vértices (mínimo 3)." },
];

export function MapPage() {
  const search = route.useSearch();
  const regions = useAllRegions();
  const triggered = useTriggeredWindows();
  const tenants = useAllTenants();

  const [showRegions, setShowRegions] = useState(true);
  const [showResults, setShowResults] = useState(true);
  const [mode, setMode] = useState<DrawMode>("inspect");
  const [radiusCenter, setRadiusCenter] = useState<LatLon | null>(null);
  const [radiusKm, setRadiusKm] = useState("5");
  const [polygon, setPolygon] = useState<LatLon[]>([]);
  const [tenantId, setTenantId] = useState("");
  const [geoSearch, setGeoSearch] = useState<GeoSearch | null>(null);
  const [geoPage, setGeoPage] = useState({ page: 1, pageSize: 10 });
  const [selected, setSelected] = useState<string>();
  const [inspected, setInspected] = useState<LatLon | null>(
    search.lat != null && search.lon != null ? { latitude: search.lat, longitude: search.lon } : null,
  );
  const [evalPage, setEvalPage] = useState({ page: 1, pageSize: 10 });

  const radiusMeters = Number(radiusKm.replace(",", ".")) * 1000;
  const radiusValid = Number.isFinite(radiusMeters) && radiusMeters > 0;
  const results = useGeoSearch(geoSearch, geoPage.page, geoPage.pageSize);
  const cell = inspected ? riskCell(inspected.latitude, inspected.longitude) : null;
  const evaluations = useEvaluations(cell, evalPage.page, evalPage.pageSize);

  const triggeredByRegion = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of triggered.data?.items ?? []) m.set(w.region, (m.get(w.region) ?? 0) + 1);
    return m;
  }, [triggered.data]);

  function onMapClick(p: LatLon) {
    if (mode === "inspect") {
      setInspected(p);
      setEvalPage((s) => ({ ...s, page: 1 }));
    } else if (mode === "radius") setRadiusCenter(p);
    else setPolygon((pts) => [...pts, p]);
  }

  const canSearch =
    mode === "radius" ? !!radiusCenter && radiusValid : mode === "polygon" ? polygon.length >= 3 : false;

  function runSearch() {
    setGeoPage((s) => ({ ...s, page: 1 }));
    setSelected(undefined);
    setGeoSearch(
      mode === "radius"
        ? { kind: "radius", center: radiusCenter!, radiusMeters, tenantId: tenantId || undefined }
        : { kind: "polygon", polygon, tenantId: tenantId || undefined },
    );
  }

  const selectedResult = results.data?.items.find((r) => r.collectionId === selected);
  const initialView =
    search.lat != null && search.lon != null
      ? { latitude: search.lat, longitude: search.lon, zoom: search.zoom ?? 7 }
      : undefined;

  return (
    <>
      <PageHeader
        title="Mapa"
        description="Regiões do catálogo, busca geográfica de eventos e avaliações de risco."
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_26rem]">
        <div className="relative h-[70vh] min-h-96 overflow-hidden rounded-lg border bg-muted">
          <Suspense fallback={<Skeleton className="h-full w-full" />}>
            <MapView
              regions={regions.data?.items ?? []}
              triggeredByRegion={triggeredByRegion}
              showRegions={showRegions}
              results={results.data?.items ?? []}
              showResults={showResults && !!geoSearch}
              mode={mode}
              radiusCenter={radiusCenter}
              radiusMeters={radiusValid ? radiusMeters : 0}
              polygon={polygon}
              inspectedPoint={inspected}
              focusRegion={search.region}
              initialView={initialView}
              onMapClick={onMapClick}
              selectedResult={selected}
              onSelectResult={setSelected}
            />
          </Suspense>
          {showRegions && (
            <div className="absolute bottom-8 left-2 rounded-md bg-surface/90 p-2 text-xs shadow">
              <p className="mb-1 font-medium">Alertas disparados na região</p>
              <ul className="flex gap-2">
                {REGION_RAMP.map((s) => (
                  <li key={s.label} className="flex items-center gap-1">
                    <span
                      className="inline-block size-3 rounded-sm border border-slate-400 dark:border-slate-500"
                      style={{ background: s.color }}
                      aria-hidden
                    />
                    {s.label}
                  </li>
                ))}
              </ul>
              {triggered.data?.truncated && (
                <p className="mt-1 text-muted-foreground">Contagem parcial (mais de 250 disparos).</p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Camadas e ferramenta</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <fieldset className="flex flex-wrap gap-4 text-sm">
                <legend className="sr-only">Camadas</legend>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={showRegions}
                    onChange={(e) => setShowRegions(e.target.checked)}
                  />
                  Regiões do catálogo
                  {regions.isPending && <span className="text-xs text-muted-foreground">(carregando)</span>}
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={showResults}
                    onChange={(e) => setShowResults(e.target.checked)}
                  />
                  Resultados da busca
                </label>
              </fieldset>
              {(regions.error || triggered.error) && (
                <ErrorState
                  error={regions.error ?? triggered.error}
                  onRetry={() => {
                    void regions.refetch();
                    void triggered.refetch();
                  }}
                  className="py-2"
                />
              )}
              <div
                role="radiogroup"
                aria-label="Ferramenta"
                className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1"
              >
                {MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={mode === m.value}
                    onClick={() => setMode(m.value)}
                    className={cn(
                      "cursor-pointer rounded px-2 py-1.5 text-sm",
                      mode === m.value
                        ? "bg-surface font-medium shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{MODES.find((m) => m.value === mode)?.hint}</p>

              {mode !== "inspect" && (
                <div className="space-y-3">
                  {mode === "radius" ? (
                    <div className="flex items-end gap-3">
                      <Field
                        label="Raio (km)"
                        htmlFor="geo-radius"
                        error={radiusValid ? undefined : ["O raio deve ser maior que zero."]}
                      >
                        <Input
                          id="geo-radius"
                          inputMode="decimal"
                          value={radiusKm}
                          aria-invalid={!radiusValid || undefined}
                          onChange={(e) => setRadiusKm(e.target.value)}
                          className="w-28"
                        />
                      </Field>
                      <p className="pb-2 text-xs text-muted-foreground">
                        {radiusCenter
                          ? `Centro ${formatCoordinate(radiusCenter.latitude)}, ${formatCoordinate(radiusCenter.longitude)}`
                          : "Sem centro"}
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {formatNumber(polygon.length)} vértice(s)
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={polygon.length === 0}
                        onClick={() => setPolygon((p) => p.slice(0, -1))}
                      >
                        Desfazer
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={polygon.length === 0}
                        onClick={() => setPolygon([])}
                      >
                        Limpar
                      </Button>
                    </div>
                  )}
                  <Field label="Tenant (opcional)" htmlFor="geo-tenant">
                    <Select id="geo-tenant" value={tenantId} onChange={(e) => setTenantId(e.target.value)}>
                      <option value="">Todos os tenants</option>
                      {(tenants.data?.items ?? []).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Button onClick={runSearch} disabled={!canSearch} className="w-full">
                    Buscar eventos
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {mode === "inspect" && (
            <Card>
              <CardHeader>
                <CardTitle>
                  {cell ? `Avaliações da célula ${cell.latitude}, ${cell.longitude}` : "Avaliações de risco"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!cell ? (
                  <p className="text-sm text-muted-foreground">Clique num ponto do mapa.</p>
                ) : (
                  <DataTable
                    columns={evaluationColumns.filter((c) => c.header !== "Célula" && c.header !== "Id")}
                    data={evaluations.data}
                    isLoading={evaluations.isPending}
                    isFetching={evaluations.isFetching}
                    error={evaluations.error}
                    onRetry={() => void evaluations.refetch()}
                    emptyMessage="Nenhuma avaliação nesta célula."
                    rowKey={(r, i) => r.id ?? String(i)}
                    caption="Avaliações da célula"
                    pagination={{
                      ...evalPage,
                      onChange: (page, pageSize) => setEvalPage({ page, pageSize }),
                    }}
                  />
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {geoSearch && (
        <section className="mt-6 space-y-3" aria-labelledby="geo-results">
          <h2 id="geo-results" className="text-sm font-semibold">
            Resultados da busca por {geoSearch.kind === "radius" ? "raio" : "polígono"}
          </h2>
          <DataTable
            columns={resultColumns}
            data={results.data}
            isLoading={results.isPending}
            isFetching={results.isFetching}
            error={results.error}
            onRetry={() => void results.refetch()}
            emptyMessage="Nenhum evento na área."
            rowKey={(r, i) => `${r.collectionId}-${i}`}
            caption="Resultados da busca geográfica"
            onRowClick={(r) => setSelected(r.collectionId)}
            isRowSelected={(r) => r.collectionId === selected}
            pagination={{ ...geoPage, onChange: (page, pageSize) => setGeoPage({ page, pageSize }) }}
          />
          {selectedResult && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  Coleta <ShortId id={selectedResult.collectionId} />
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                <JsonView value={selectedResult.payload} summary="payload" />
                <JsonView value={selectedResult.result} summary="result" />
              </CardContent>
            </Card>
          )}
        </section>
      )}
    </>
  );
}
