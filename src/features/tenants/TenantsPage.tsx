import { getRouteApi, Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { TENANT_STATUSES, useAllTenants, usePlanNames, useTenants, type Tenant } from "@/api/tenantsBilling";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { FilterBar } from "@/components/FilterBar";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge, statusLabel } from "@/components/StatusBadge";
import { fieldErrors } from "@/components/states";
import { Field, Input, Select } from "@/components/ui/input";
import { matchesQuery, paginateLocal } from "@/lib/search";
import { DEFAULT_PAGE_SIZE } from "@/routes/search";

const route = getRouteApi("/app/tenants");

export function TenantsPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const page = search.page ?? 1;
  const pageSize = search.pageSize ?? DEFAULT_PAGE_SIZE;
  const searching = !!search.q;
  // Sem busca, a paginação é do servidor. Com busca, filtra a lista completa (a mesma que alimenta os
  // nomes de tenant em todo o portal) e pagina aqui.
  const server = useTenants(page, pageSize, search.status);
  const all = useAllTenants();
  const plans = usePlanNames();
  const [draft, setDraft] = useState(search.q ?? "");
  const q = searching ? all : server;
  const data = useMemo(() => {
    if (!searching) return server.data;
    if (!all.data) return undefined;
    const term = search.q ?? "";
    const items = all.data.items
      .filter((t) => !search.status || t.status === search.status)
      .filter((t) => matchesQuery(term, [t.name, t.region, t.id]))
      .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "pt-BR"));
    return paginateLocal(items, page, pageSize);
  }, [searching, server.data, all.data, search.q, search.status, page, pageSize]);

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
        activeCount={(search.status ? 1 : 0) + (search.q ? 1 : 0)}
        onClear={() => {
          setDraft("");
          void navigate({ search: {} });
        }}
        note={
          searching && all.data?.truncated
            ? "A busca considera os primeiros 1.000 tenants por nome."
            : undefined
        }
      >
        <Field label="Buscar" htmlFor="tenant-q" className="min-w-64 grow sm:grow-0">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-subtle-foreground"
              aria-hidden
            />
            <Input
              id="tenant-q"
              type="search"
              className="w-full pl-8 sm:w-72"
              placeholder="Nome, região ou id"
              value={draft}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => {
                setDraft(e.target.value);
                void navigate({
                  search: (prev) => ({ ...prev, q: e.target.value.trim() || undefined, page: undefined }),
                  replace: true,
                });
              }}
            />
          </div>
        </Field>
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
        data={data}
        isLoading={q.isPending}
        isFetching={q.isFetching}
        error={q.error}
        onRetry={() => void q.refetch()}
        emptyMessage={
          search.q
            ? `Nenhum tenant corresponde a “${search.q}”.`
            : search.status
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
