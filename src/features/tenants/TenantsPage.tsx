import { getRouteApi, Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { TENANT_STATUSES, usePlanNames, useTenants, type Tenant } from "@/api/tenantsBilling";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { FilterBar } from "@/components/FilterBar";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge, statusLabel } from "@/components/StatusBadge";
import { fieldErrors } from "@/components/states";
import { Field, Select } from "@/components/ui/input";
import { DEFAULT_PAGE_SIZE } from "@/routes/search";

const route = getRouteApi("/app/tenants");

export function TenantsPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const page = search.page ?? 1;
  const pageSize = search.pageSize ?? DEFAULT_PAGE_SIZE;
  const q = useTenants(page, pageSize, search.status);
  const plans = usePlanNames();

  const columns = useMemo<ColumnDef<Tenant, unknown>[]>(
    () => [
      {
        header: "Nome",
        cell: ({ row }) => (
          <Link
            to="/tenants/$tenantId"
            params={{ tenantId: row.original.id }}
            className="inline-block max-w-72 truncate align-bottom font-medium hover:underline"
            title={row.original.name ?? undefined}
          >
            {row.original.name}
          </Link>
        ),
      },
      { header: "Status", cell: ({ row }) => <StatusBadge value={row.original.status} /> },
      { header: "Região", accessorKey: "region" },
      { header: "Fuso", accessorKey: "timeZone", meta: { muted: true } },
      {
        header: "Plano",
        cell: ({ row }) =>
          plans.get(row.original.planId)?.name ?? <span className="text-muted-foreground">—</span>,
      },
      {
        header: "Criado em",
        meta: { muted: true },
        cell: ({ row }) => <DateTime value={row.original.createdAt} timeZone={row.original.timeZone} />,
      },
    ],
    [plans],
  );

  return (
    <>
      <PageHeader title="Tenants" description="Organizações clientes da plataforma, ordenadas por nome." />
      <FilterBar
        className="mb-4"
        activeCount={search.status ? 1 : 0}
        onClear={() => void navigate({ search: {} })}
      >
        <Field label="Status" htmlFor="tenant-status" error={fieldErrors(q.error, "status")}>
          <Select
            id="tenant-status"
            value={search.status ?? ""}
            onChange={(e) =>
              void navigate({
                search: (prev) => ({
                  ...prev,
                  status: (e.target.value || undefined) as typeof prev.status,
                  page: undefined,
                }),
              })
            }
          >
            <option value="">Todos</option>
            {TENANT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </Select>
        </Field>
      </FilterBar>
      <DataTable
        columns={columns}
        data={q.data}
        isLoading={q.isPending}
        isFetching={q.isFetching}
        error={q.error}
        onRetry={() => void q.refetch()}
        emptyMessage={
          search.status
            ? `Nenhum tenant com status ${statusLabel(search.status).toLowerCase()}.`
            : "Nenhum tenant cadastrado."
        }
        rowKey={(t) => t.id}
        caption="Tenants"
        pagination={{
          page,
          pageSize,
          onChange: (p, s) => void navigate({ search: (prev) => ({ ...prev, page: p, pageSize: s }) }),
        }}
      />
    </>
  );
}
