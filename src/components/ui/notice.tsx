import { cva, type VariantProps } from "class-variance-authority";
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const notice = cva("flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-sm", {
  variants: {
    tone: {
      info: "border-border bg-muted/60 text-foreground",
      success: "border-success-border bg-success-surface text-success",
      warning: "border-warning-border bg-warning-surface text-warning",
      danger: "border-danger-border bg-danger-surface text-danger",
    },
  },
  defaultVariants: { tone: "info" },
});

const ICONS: Record<NonNullable<VariantProps<typeof notice>["tone"]>, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
};

/** Aviso em linha: o ícone e o texto carregam o significado, a cor só reforça. */
export function Notice({
  tone,
  className,
  children,
  icon,
  ...p
}: ComponentProps<"div"> & VariantProps<typeof notice> & { icon?: LucideIcon | null }) {
  const Icon = icon === null ? null : (icon ?? ICONS[tone ?? "info"]);
  return (
    <div className={cn(notice({ tone }), className)} {...p}>
      {Icon && <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
