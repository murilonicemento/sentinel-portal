import type { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";
import { useDeliveryAttempts, type DeliveryAttempt } from "@/api/channels";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { StatusBadge } from "@/components/StatusBadge";
import { TenantName } from "@/components/TenantName";
import { formatNumber } from "@/lib/format";

const columns: ColumnDef<DeliveryAttempt, unknown>[] = [
  { header: "Horário", cell: ({ row }) => <DateTime value={row.original.timestamp} seconds /> },
  { header: "Canal", accessorKey: "channel" },
  { header: "Provedor", accessorKey: "provider" },
  { header: "Status", cell: ({ row }) => <StatusBadge value={row.original.status} /> },
  {
    header: "Tentativas",
    cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.attemptCount)}</span>,
  },
  {
    header: "Erro",
    cell: ({ row }) =>
      row.original.errorMessage ? (
        // Mensagem de um provedor externo: só texto.
        <span
          className="line-clamp-2 max-w-xs text-xs text-red-800 dark:text-red-300"
          title={row.original.errorMessage}
        >
          {row.original.errorMessage}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  { header: "Tenant", cell: ({ row }) => <TenantName id={row.original.tenantId} /> },
];

const columnsWithoutTenant = columns.filter((c) => c.header !== "Tenant");

/** Tentativas de entrega de uma notificação, com paginação local ao bloco. */
export function DeliveryAttemptsTable({
  eventId,
  showTenant = true,
  emptyMessage = "Nenhuma tentativa de entrega para esta notificação.",
  page: controlledPage,
  pageSize: controlledPageSize,
  onPageChange,
}: {
  eventId: string;
  /** No detalhe do alerta o tenant já é o da janela. */
  showTenant?: boolean;
  emptyMessage?: string;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number, pageSize: number) => void;
}) {
  const [local, setLocal] = useState({ page: 1, pageSize: 10 });
  const page = controlledPage ?? local.page;
  const pageSize = controlledPageSize ?? local.pageSize;
  const q = useDeliveryAttempts(eventId, page, pageSize);
  return (
    <DataTable
      columns={showTenant ? columns : columnsWithoutTenant}
      data={q.data}
      isLoading={q.isPending}
      isFetching={q.isFetching}
      error={q.error}
      onRetry={() => void q.refetch()}
      emptyMessage={emptyMessage}
      rowKey={(a) => a.attemptId}
      caption={`Tentativas de entrega de ${eventId}`}
      pagination={{
        page,
        pageSize,
        onChange: (p, s) => (onPageChange ? onPageChange(p, s) : setLocal({ page: p, pageSize: s })),
      }}
    />
  );
}
