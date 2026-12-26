import { getRouteApi, Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { ALERT_STATUSES, useAlertWindows, type AlertWindow } from "@/api/alerts";
import { useAllRegions } from "@/api/riskCatalog";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge, statusLabel } from "@/components/StatusBadge";
import { TenantName } from "@/components/TenantName";
import { fieldErrors } from "@/components/states";
import { Field, Select } from "@/components/ui/input";
import { formatNumber, formatScore } from "@/lib/format";
import { DEFAULT_PAGE_SIZE } from "@/routes/search";

const route = getRouteApi("/app/alerts");

export function AlertsPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const regions = useAllRegions();
  const page = search.page ?? 1;
  const pageSize = search.pageSize ?? DEFAULT_PAGE_SIZE;
  // A API exige status ou região: sem nada na URL, começa em Triggered. "all" = sem filtro de status.
  const status =
    search.status === "all" ? undefined : (search.status ?? (search.region ? undefined : "Triggered"));
  const region = search.region;
  const q = useAlertWindows({ status, region, page, pageSize });
  const needsFilter = !status && !region;
  const set = (patch: Partial<typeof search>) =>
    void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }) });

  const columns = useMemo<ColumnDef<AlertWindow, unknown>[]>(
    () => [
      {
        header: "Aberta em",
        cell: ({ row }) => (
          <Link to="/alerts/$alertId" params={{ alertId: row.original.id }} className="hover:underline">
            <DateTime value={row.original.openedAt} />
          </Link>
        ),
      },
      { header: "Região", accessorKey: "region" },
      { header: "Tipo de risco", accessorKey: "riskType" },
      { header: "Tenant", cell: ({ row }) => <TenantName id={row.original.tenantId} /> },
      { header: "Status", cell: ({ row }) => <StatusBadge value={row.original.status} /> },
      { header: "Escalonamento", cell: ({ row }) => <StatusBadge value={row.original.escalationLevel} /> },
      {
        header: "Score final",
        cell: ({ row }) => <span className="tabular-nums">{formatScore(row.original.finalRiskScore)}</span>,
      },
      {
        header: "Sinais",
        cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.signalCount)}</span>,
      },
      { header: "Confirmada em", cell: ({ row }) => <DateTime value={row.original.confirmedAt} /> },
    ],
    [],
  );

  return (
    <>
      <PageHeader title="Alertas" description="Janelas de alerta, das mais novas para as mais antigas." />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Status" htmlFor="al-status" error={fieldErrors(q.error, "status")}>
          <Select
            id="al-status"
            value={search.status === "all" || (!search.status && region) ? "all" : (status ?? "")}
            onChange={(e) => set({ status: e.target.value as typeof search.status })}
          >
            <option value="all" disabled={!region}>
              Todos{region ? "" : " (escolha uma região)"}
            </option>
            {ALERT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Região" htmlFor="al-region" error={fieldErrors(q.error, "region")}>
          <Select
            id="al-region"
            value={region ?? ""}
            onChange={(e) => {
              const next = e.target.value || undefined;
              // Sem região, "Todos" deixaria a consulta sem filtro: volta para Triggered.
              set({
                region: next,
                ...(!next && search.status === "all" ? { status: "Triggered" as const } : {}),
              });
            }}
          >
            <option value="">Todas</option>
            {(regions.data?.items ?? []).map((r) => (
              <option key={r.regionId} value={r.regionCode}>
                {r.regionCode}
              </option>
            ))}
          </Select>
        </Field>
        <p className="pb-2 text-xs text-muted-foreground">A consulta exige um status ou uma região.</p>
      </div>
      {needsFilter ? (
        <p className="text-sm text-muted-foreground">Escolha um status ou uma região.</p>
      ) : (
        <DataTable
          columns={columns}
          data={q.data}
          isLoading={q.isPending}
          isFetching={q.isFetching}
          error={q.error}
          onRetry={() => void q.refetch()}
          emptyMessage={
            status === "Triggered" && !region
              ? "Nenhum alerta disparado agora."
              : "Nenhuma janela de alerta com esses filtros."
          }
          rowKey={(w) => w.id}
          caption="Janelas de alerta"
          onRowClick={(w) => void navigate({ to: "/alerts/$alertId", params: { alertId: w.id } })}
          pagination={{ page, pageSize, onChange: (p, s) => set({ page: p, pageSize: s }) }}
        />
      )}
    </>
  );
}
