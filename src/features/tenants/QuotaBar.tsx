import type { ResourceQuota } from "@/api/tenantsBilling";
import { StatusBadge, statusTone } from "@/components/StatusBadge";
import { cn } from "@/lib/cn";
import { formatNumber, formatPercent } from "@/lib/format";

export const QUOTA_LABELS = {
  events: "Eventos",
  alerts: "Alertas",
  apiRequests: "Requisições de API",
  channels: "Canais",
} as const;

const barColor = {
  success: "bg-emerald-600 dark:bg-emerald-500",
  warning: "bg-amber-500 dark:bg-amber-400",
  danger: "bg-red-600 dark:bg-red-500",
} as const;

export function QuotaBar({
  resource,
  quota,
  compact,
}: {
  resource: keyof typeof QUOTA_LABELS;
  quota: ResourceQuota;
  compact?: boolean;
}) {
  const tone = statusTone(quota.status);
  const color = barColor[tone as keyof typeof barColor] ?? "bg-slate-500";
  const pct = Math.min(Math.max(quota.percentage, 0), 100);
  const label = QUOTA_LABELS[resource];
  return (
    <div className={cn("space-y-1.5", !compact && "rounded-lg border p-4")}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        {!compact && <StatusBadge value={quota.status} />}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        aria-valuetext={`${formatPercent(quota.percentage)} (${formatNumber(quota.used)} de ${formatNumber(quota.limit)})`}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full origin-left animate-grow-x rounded-full transition-[width] duration-500 ease-(--ease-standard)",
            color,
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>
          {formatNumber(quota.used)} / {formatNumber(quota.limit)}
        </span>
        <span>{formatPercent(quota.percentage)}</span>
      </p>
    </div>
  );
}
