import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Contêiner de uma seção de dados. `min-w-0`: dentro de grid/flex, o conteúdo largo rola em vez de esticar a página. */
export const Card = ({ className, ...p }: ComponentProps<"section">) => (
  <section
    className={cn("min-w-0 rounded-lg border bg-surface shadow-[var(--shadow-card)]", className)}
    {...p}
  />
);
export const CardHeader = ({ className, ...p }: ComponentProps<"div">) => (
  <div
    className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pt-4", className)}
    {...p}
  />
);
export const CardTitle = ({ className, ...p }: ComponentProps<"h2">) => (
  <h2 className={cn("text-sm font-semibold tracking-tight", className)} {...p} />
);
export const CardDescription = ({ className, ...p }: ComponentProps<"p">) => (
  <p className={cn("mt-0.5 text-xs text-muted-foreground", className)} {...p} />
);
export const CardContent = ({ className, ...p }: ComponentProps<"div">) => (
  <div className={cn("p-4", className)} {...p} />
);
/** Link de ação no canto do cabeçalho ("Ver todos"). */
export const cardActionClass =
  "inline-flex items-center gap-1 rounded text-xs font-medium text-primary hover:underline underline-offset-4";
