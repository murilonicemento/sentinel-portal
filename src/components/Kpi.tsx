import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatNumber, formatPercent } from "@/lib/format";
import { percentChange } from "@/lib/labels";
import { Skeleton } from "./ui/skeleton";

/**
 * Faixa de indicadores: uma superfície só com divisórias, em vez de um cartão por número. Lê como uma
 * linha de painel, com o número em destaque e o contexto abaixo.
 */
export function KpiStrip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-2 overflow-hidden rounded-lg border bg-surface shadow-[var(--shadow-card)] sm:grid-cols-3 xl:grid-flow-col xl:auto-cols-fr xl:grid-cols-none",
        "[&>*]:border-b [&>*]:border-r [&>*]:border-border",
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface Trend {
  current: number;
  previous: number;
  /** "vs. 24 h anteriores" */
  label: string;
}

export function Kpi({
  label,
  value,
  hint,
  trend,
  loading,
  emphasis,
  link,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  trend?: Trend;
  loading?: boolean;
  /** Um indicador que pede atenção agora (ex.: alertas disparados). Texto, não só cor. */
  emphasis?: "danger";
  link?: LinkProps & { label: string };
}) {
  const body = (
    <>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {emphasis === "danger" && <span aria-hidden className="size-1.5 rounded-full bg-danger" />}
        {label}
      </p>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-16" />
      ) : (
        <p
          className={cn(
            "mt-1 animate-fade-in text-2xl font-semibold tracking-tight tabular-nums",
            emphasis === "danger" && "text-danger",
          )}
        >
          {value}
        </p>
      )}
      <div className="mt-1 min-h-4 text-xs text-muted-foreground">
        {!loading && trend ? <TrendLine trend={trend} /> : !loading && hint}
      </div>
    </>
  );
  const cellClass = "relative -mb-px -mr-px min-w-0 p-4";
  return link ? (
    <Link
      {...link}
      aria-label={undefined}
      className={cn(cellClass, "group transition-colors hover:bg-muted/40")}
    >
      {body}
      <span className="sr-only">{link.label}</span>
      <ArrowRight
        aria-hidden
        className="absolute top-4 right-4 size-3.5 -translate-x-1 text-subtle-foreground opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
      />
    </Link>
  ) : (
    <div className={cellClass}>{body}</div>
  );
}

/** Seta e percentual com texto: "↑ 12% vs. 24 h anteriores". Mais eventos não é bom nem ruim: sem cor. */
export function TrendLine({ trend }: { trend: Trend }) {
  const change = percentChange(trend.current, trend.previous);
  if (change === null) return <span>Sem base de comparação {trend.label}</span>;
  const rounded = Math.round(change);
  // Base muito pequena: o percentual engana (1 → 479 vira "47.800%"). Mostra os dois números.
  if (Math.abs(rounded) > 500) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1">
        <ArrowUpRight className="size-3.5 text-foreground" aria-hidden />
        <span className="font-medium text-foreground tabular-nums">
          {formatNumber(trend.previous)} → {formatNumber(trend.current)}
        </span>{" "}
        {trend.label}
      </span>
    );
  }
  const Icon = rounded > 0 ? ArrowUpRight : rounded < 0 ? ArrowDownRight : ArrowRight;
  const word = rounded > 0 ? "alta" : rounded < 0 ? "queda" : "estável";
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="size-3.5 text-foreground" aria-hidden />
      <span className="font-medium text-foreground tabular-nums">
        {rounded === 0 ? "0%" : formatPercent(Math.abs(rounded))}
      </span>
      <span className="sr-only">de {word}</span> {trend.label}
    </span>
  );
}
