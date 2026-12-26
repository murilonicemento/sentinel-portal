import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
} from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import type { Paged } from "@/api/client";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { EmptyState, ErrorState } from "./states";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";

export const PAGE_SIZES = [10, 25, 50] as const;

export interface DataTableProps<T> {
  columns: ColumnDef<T, unknown>[];
  /** Página do servidor; ausente enquanto carrega pela primeira vez. */
  data: Paged<T> | undefined;
  isLoading?: boolean;
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  emptyMessage: string;
  /** Paginação controlada pelo servidor; omita para uma tabela sem paginação. */
  pagination?: { page: number; pageSize: number; onChange: (page: number, pageSize: number) => void };
  onRowClick?: (row: T) => void;
  rowKey?: (row: T, index: number) => string;
  isRowSelected?: (row: T) => boolean;
  caption?: string;
}

/** Tabela única do portal: TanStack Table com manualPagination e pageCount = totalPages. */
export function DataTable<T>({
  columns,
  data,
  isLoading,
  isFetching,
  error,
  onRetry,
  emptyMessage,
  pagination,
  onRowClick,
  rowKey,
  isRowSelected,
  caption,
}: DataTableProps<T>) {
  const state: PaginationState = {
    pageIndex: (pagination?.page ?? 1) - 1,
    pageSize: pagination?.pageSize ?? 10,
  };
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table não é memoizável pelo React Compiler.
  const table = useReactTable({
    data: data?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: data?.totalPages ?? -1,
    state: { pagination: state },
    getRowId: rowKey,
  });

  const showSkeleton = isLoading && !data;
  const showError = !!error && !data;
  const colCount = columns.length;

  return (
    <div className="overflow-hidden rounded-lg border bg-surface">
      <div
        className={cn("overflow-x-auto transition-opacity", isFetching && data && "opacity-60")}
        aria-busy={isFetching}
      >
        <table className="w-full text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="border-b bg-muted/60 text-xs text-muted-foreground">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {showSkeleton &&
              Array.from({ length: Math.min(state.pageSize, 8) }, (_, i) => (
                <tr key={i} className="border-b last:border-0">
                  {Array.from({ length: colCount }, (_, j) => (
                    <td key={j} className="px-3 py-3">
                      <Skeleton className="h-4 w-full max-w-32" />
                    </td>
                  ))}
                </tr>
              ))}
            {!showSkeleton &&
              !showError &&
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className={cn(
                    "border-b last:border-0",
                    onRowClick && "cursor-pointer hover:bg-muted/60",
                    isRowSelected?.(row.original) && "bg-accent",
                  )}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onRowClick(row.original);
                          }
                        }
                      : undefined
                  }
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
        {showError && <ErrorState error={error} onRetry={onRetry} />}
        {!showSkeleton && !showError && data && data.items.length === 0 && (
          <EmptyState message={emptyMessage} />
        )}
      </div>
      {pagination && data && !showError && (
        <Pagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          totalPages={data.totalPages}
          totalItems={data.totalItems}
          onChange={pagination.onChange}
        />
      )}
      {error && data ? <ErrorState error={error} onRetry={onRetry} className="border-t py-4" /> : null}
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  totalPages,
  totalItems,
  onChange,
}: {
  page: number;
  pageSize: number;
  totalPages: number;
  totalItems: number;
  onChange: (page: number, pageSize: number) => void;
}) {
  const last = Math.max(totalPages, 1);
  return (
    <nav
      aria-label="Paginação"
      className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-2 text-xs text-muted-foreground"
    >
      <span>
        {formatNumber(totalItems)} {totalItems === 1 ? "item" : "itens"}
      </span>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1.5">
          Por página
          <select
            className="h-7 rounded border border-input bg-surface px-1 text-xs"
            value={pageSize}
            onChange={(e) => onChange(1, Number(e.target.value))}
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <span className="tabular-nums">
          Página {formatNumber(page)} de {formatNumber(last)}
        </span>
        <div className="flex gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Primeira página"
            disabled={page <= 1}
            onClick={() => onChange(1, pageSize)}
          >
            <ChevronsLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Página anterior"
            disabled={page <= 1}
            onClick={() => onChange(page - 1, pageSize)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Próxima página"
            disabled={page >= last}
            onClick={() => onChange(page + 1, pageSize)}
          >
            <ChevronRight />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Última página"
            disabled={page >= last}
            onClick={() => onChange(last, pageSize)}
          >
            <ChevronsRight />
          </Button>
        </div>
      </div>
    </nav>
  );
}
