import {
  type RowData,
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
} from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import type { CSSProperties } from "react";
import type { Paged } from "@/api/client";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { EmptyState, ErrorState } from "./states";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";

export const PAGE_SIZES = [10, 25, 50] as const;

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- a assinatura precisa dos genéricos da lib.
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Números e scores à direita, para comparar casas decimais. */
    align?: "right";
    /** Texto longo que pode quebrar linha (o padrão é uma linha só e a tabela rola). */
    wrap?: boolean;
    /** Informação secundária: menos contraste. */
    muted?: boolean;
  }
}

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
  /** Dentro de um Card: sem borda própria, alinhada às bordas do cartão. */
  embedded?: boolean;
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
  embedded,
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
    <div
      className={cn(
        "relative min-w-0 overflow-hidden bg-surface",
        embedded ? "border-t" : "rounded-lg border shadow-[var(--shadow-card)]",
      )}
    >
      {/* Recarregando com dados na tela: uma barra fina no topo, sem esconder a tabela. */}
      {isFetching && data && (
        <div aria-hidden className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-primary/15">
          <div className="h-full w-1/3 animate-[table-progress_1s_ease-in-out_infinite] bg-primary" />
        </div>
      )}
      <div
        className={cn("overflow-x-auto transition-opacity duration-200", isFetching && data && "opacity-70")}
        aria-busy={isFetching}
      >
        <table className="w-full text-left text-[13px]">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th
                    key={h.id}
                    scope="col"
                    className={cn(
                      "h-9 px-3 font-medium whitespace-nowrap first:pl-4 last:pr-4",
                      h.column.columnDef.meta?.align === "right" && "text-right",
                    )}
                  >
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
                    <td key={j} className="h-11 px-3 first:pl-4 last:pr-4">
                      <Skeleton className={cn("h-3.5", j === 0 ? "w-28" : "w-full max-w-24")} />
                    </td>
                  ))}
                </tr>
              ))}
            {!showSkeleton &&
              !showError &&
              table.getRowModel().rows.map((row, i) => (
                <tr
                  key={row.id}
                  style={{ "--row": i } as CSSProperties}
                  className={cn(
                    "animate-row-in border-b transition-colors last:border-0 hover:bg-muted/40",
                    onRowClick &&
                      "cursor-pointer focus-visible:bg-muted/60 focus-visible:outline-offset-[-2px]",
                    isRowSelected?.(row.original) &&
                      "bg-accent shadow-[inset_2px_0_0_var(--color-primary)] hover:bg-accent",
                  )}
                  aria-selected={isRowSelected ? isRowSelected(row.original) : undefined}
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
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta;
                    return (
                      <td
                        key={cell.id}
                        className={cn(
                          "h-11 px-3 py-2 align-middle first:pl-4 last:pr-4",
                          meta?.wrap ? "min-w-36 max-w-96" : "whitespace-nowrap",
                          meta?.align === "right" && "text-right tabular-nums",
                          meta?.muted && "text-muted-foreground",
                        )}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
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
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-4 py-2 text-xs text-muted-foreground"
    >
      <span className="tabular-nums">
        {totalItems > 0
          ? `${formatNumber((page - 1) * pageSize + 1)}–${formatNumber(Math.min(page * pageSize, totalItems))} de ${formatNumber(totalItems)}`
          : "0 itens"}
      </span>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-1.5">
          <span className="hidden sm:inline">Por página</span>
          <span className="sr-only sm:hidden">Itens por página</span>
          <select
            className="h-7 cursor-pointer rounded-md border border-input bg-surface px-1.5 text-xs text-foreground hover:border-muted-foreground"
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
