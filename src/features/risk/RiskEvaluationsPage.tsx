import { Search } from "lucide-react";
import { getRouteApi } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { useState, type FormEvent } from "react";
import { useEvaluations, type RiskEvaluation } from "@/api/riskEvaluation";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { FilterBar } from "@/components/FilterBar";
import { PageHeader } from "@/components/PageHeader";
import { ShortId } from "@/components/ShortId";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { formatScore } from "@/lib/format";
import { riskCell } from "@/lib/geo";
import { DEFAULT_PAGE_SIZE } from "@/routes/search";

const route = getRouteApi("/app/risk-evaluations");

export const evaluationColumns: ColumnDef<RiskEvaluation, unknown>[] = [
  { header: "Horário", cell: ({ row }) => <DateTime value={row.original.timestamp} /> },
  {
    header: "Score",
    meta: { align: "right" },
    cell: ({ row }) => formatScore(row.original.score),
  },
  { header: "Nível", cell: ({ row }) => <StatusBadge value={row.original.level} /> },
  {
    header: "Célula",
    cell: ({ row }) => (
      <span className="font-mono text-xs">
        {row.original.latitude}, {row.original.longitude}
      </span>
    ),
  },
  { header: "Id", cell: ({ row }) => <ShortId id={row.original.id} /> },
];

export function RiskEvaluationsPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [lat, setLat] = useState(search.lat?.toString() ?? "");
  const [lon, setLon] = useState(search.lon?.toString() ?? "");
  const [formError, setFormError] = useState<string>();
  const cell =
    search.lat != null && search.lon != null ? { latitude: search.lat, longitude: search.lon } : null;
  const page = search.page ?? 1;
  const pageSize = search.pageSize ?? DEFAULT_PAGE_SIZE;
  const q = useEvaluations(cell, page, pageSize);

  function submit(e: FormEvent) {
    e.preventDefault();
    const la = Number(lat.replace(",", "."));
    const lo = Number(lon.replace(",", "."));
    if (
      !lat.trim() ||
      !lon.trim() ||
      !Number.isFinite(la) ||
      !Number.isFinite(lo) ||
      Math.abs(la) > 90 ||
      Math.abs(lo) > 180
    ) {
      setFormError("Latitude entre -90 e 90 e longitude entre -180 e 180.");
      return;
    }
    setFormError(undefined);
    // Posições decimais caem na célula truncada (-22,9 vira -22).
    const c = riskCell(la, lo);
    setLat(String(c.latitude));
    setLon(String(c.longitude));
    void navigate({ search: { lat: c.latitude, lon: c.longitude } });
  }

  return (
    <>
      <PageHeader
        title="Avaliações de risco"
        description="Avaliações de uma célula de 1 grau, das mais novas para as mais antigas."
      />
      <form onSubmit={submit} className="mb-4">
        <FilterBar
          label="Célula consultada"
          note="Coordenadas decimais são truncadas para a célula de 1 grau (−22,9 vira −22)."
        >
          <Field label="Latitude (inteira)" htmlFor="ev-lat" error={formError ? [formError] : undefined}>
            <Input
              id="ev-lat"
              inputMode="decimal"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="-22"
            />
          </Field>
          <Field label="Longitude (inteira)" htmlFor="ev-lon">
            <Input
              id="ev-lon"
              inputMode="decimal"
              value={lon}
              onChange={(e) => setLon(e.target.value)}
              placeholder="-43"
            />
          </Field>
          <Button type="submit" className="mb-px">
            <Search aria-hidden /> Consultar
          </Button>
        </FilterBar>
      </form>
      {!cell ? (
        <p className="text-sm text-muted-foreground">Informe uma célula, ou clique num ponto do mapa.</p>
      ) : (
        <DataTable
          columns={evaluationColumns}
          data={q.data}
          isLoading={q.isPending}
          isFetching={q.isFetching}
          error={q.error}
          onRetry={() => void q.refetch()}
          emptyMessage={`Nenhuma avaliação na célula ${cell.latitude}, ${cell.longitude}.`}
          rowKey={(r, i) => r.id ?? String(i)}
          caption="Avaliações de risco"
          pagination={{
            page,
            pageSize,
            onChange: (p, s) => void navigate({ search: (prev) => ({ ...prev, page: p, pageSize: s }) }),
          }}
        />
      )}
    </>
  );
}
