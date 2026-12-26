import { getRouteApi } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { usePlans, type Plan } from "@/api/tenantsBilling";
import { DataTable } from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { formatNumber, formatPercent } from "@/lib/format";
import { DEFAULT_PAGE_SIZE } from "@/routes/search";

const route = getRouteApi("/app/plans");

const num =
  (key: keyof Plan) =>
  ({ row }: { row: { original: Plan } }) => (
    <span className="tabular-nums">{formatNumber(row.original[key] as number)}</span>
  );

const columns: ColumnDef<Plan, unknown>[] = [
  { header: "Nome", cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
  { header: "Eventos/mês", meta: { align: "right" }, cell: num("maxEventsPerMonth") },
  { header: "Alertas/mês", meta: { align: "right" }, cell: num("maxAlertsPerMonth") },
  { header: "Requisições de API/mês", meta: { align: "right" }, cell: num("maxApiRequestsPerMonth") },
  { header: "Canais/mês", meta: { align: "right" }, cell: num("maxChannelsPerMonth") },
  {
    header: "Aviso em",
    meta: { align: "right" },
    cell: ({ row }) => formatPercent(row.original.softLimitPercentage),
  },
  {
    header: "Bloqueio em",
    meta: { align: "right" },
    cell: ({ row }) => formatPercent(row.original.hardLimitPercentage),
  },
  {
    header: "Situação",
    cell: ({ row }) => (
      <StatusBadge
        value={row.original.isActive ? "Ativo" : "Inativo"}
        tone={row.original.isActive ? "success" : "neutral"}
      />
    ),
  },
];

export function PlansPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const page = search.page ?? 1;
  const pageSize = search.pageSize ?? DEFAULT_PAGE_SIZE;
  const q = usePlans(page, pageSize);
  return (
    <>
      <PageHeader title="Planos" description="Limites mensais e percentuais de aviso e de bloqueio." />
      <DataTable
        columns={columns}
        data={q.data}
        isLoading={q.isPending}
        isFetching={q.isFetching}
        error={q.error}
        onRetry={() => void q.refetch()}
        emptyMessage="Nenhum plano cadastrado."
        rowKey={(p) => p.id}
        caption="Planos"
        pagination={{
          page,
          pageSize,
          onChange: (p, s) => void navigate({ search: { page: p, pageSize: s } }),
        }}
      />
    </>
  );
}
