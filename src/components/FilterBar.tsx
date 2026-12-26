import { SlidersHorizontal, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./ui/button";

/**
 * Barra de filtros de uma lista: campos numa linha que quebra, "Limpar filtros" quando há algum ativo
 * e uma nota sobre o que o filtro faz (ex.: só filtra a página carregada).
 */
export function FilterBar({
  children,
  activeCount = 0,
  onClear,
  note,
  label = "Filtros",
  className,
}: {
  children: ReactNode;
  activeCount?: number;
  onClear?: () => void;
  note?: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("min-w-0 rounded-lg border bg-surface p-3", className)}
    >
      <div className="flex flex-wrap items-end gap-3">
        {children}
        {onClear && activeCount > 0 && (
          <Button variant="ghost" size="sm" className="mb-0.5 h-8" onClick={onClear}>
            <X aria-hidden /> Limpar filtros
            <span className="rounded bg-muted px-1 text-[11px] tabular-nums">{activeCount}</span>
          </Button>
        )}
      </div>
      {note && (
        <p className="mt-2.5 flex items-start gap-1.5 text-xs text-muted-foreground">
          <SlidersHorizontal className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>{note}</span>
        </p>
      )}
    </div>
  );
}
