import { cn } from "@/lib/cn";

export type Tone = "success" | "warning" | "serious" | "danger" | "info" | "neutral";

const toneClass: Record<Tone, string> = {
  success:
    "bg-emerald-50 text-emerald-800 ring-emerald-600/30 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-400/30",
  warning:
    "bg-amber-50 text-amber-900 ring-amber-600/40 dark:bg-amber-950/60 dark:text-amber-200 dark:ring-amber-400/40",
  serious:
    "bg-orange-50 text-orange-900 ring-orange-600/40 dark:bg-orange-950/60 dark:text-orange-200 dark:ring-orange-400/40",
  danger: "bg-red-50 text-red-800 ring-red-600/30 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-400/30",
  info: "bg-sky-50 text-sky-800 ring-sky-600/30 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-400/30",
  neutral:
    "bg-slate-100 text-slate-700 ring-slate-500/30 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-400/30",
};

const dotClass: Record<Tone, string> = {
  success: "bg-emerald-600 dark:bg-emerald-400",
  warning: "bg-amber-500 dark:bg-amber-400",
  serious: "bg-orange-600 dark:bg-orange-400",
  danger: "bg-red-600 dark:bg-red-400",
  info: "bg-sky-600 dark:bg-sky-400",
  neutral: "bg-slate-500 dark:bg-slate-400",
};

const tones: Record<string, Tone> = {
  // tenants
  Active: "success",
  Suspended: "warning",
  Canceled: "neutral",
  Pending: "info",
  // janelas de alerta
  Open: "info",
  Triggered: "danger",
  Closed: "neutral",
  Expired: "neutral",
  // cota
  WithinLimit: "success",
  SoftLimit: "warning",
  HardLimit: "danger",
  // entregas
  Sent: "success",
  Failed: "danger",
  Retried: "warning",
  // risco e severidade
  Low: "success",
  Moderate: "warning",
  Medium: "warning",
  High: "serious",
  Critical: "danger",
  Extreme: "danger",
  // processamento
  Healthy: "success",
  Degraded: "warning",
  Unhealthy: "danger",
  // escalonamento
  Level1: "warning",
  Level2: "serious",
  Level3: "danger",
};

/** Rótulos em pt-BR; o valor original fica no title. */
const labels: Record<string, string> = {
  Active: "Ativo",
  Suspended: "Suspenso",
  Canceled: "Cancelado",
  Pending: "Pendente",
  Open: "Aberta",
  Triggered: "Disparada",
  Closed: "Fechada",
  Expired: "Expirada",
  WithinLimit: "Dentro do limite",
  SoftLimit: "Limite de aviso",
  HardLimit: "Limite de bloqueio",
  Sent: "Enviada",
  Failed: "Falhou",
  Retried: "Repetida",
  Low: "Baixo",
  Moderate: "Moderado",
  Medium: "Médio",
  High: "Alto",
  Critical: "Crítico",
  Extreme: "Extremo",
  Healthy: "Saudável",
  Degraded: "Degradado",
  Unhealthy: "Com falha",
  Level1: "Nível 1",
  Level2: "Nível 2",
  Level3: "Nível 3",
};

export const statusLabel = (value: string) => labels[value] ?? value;
export const statusTone = (value: string): Tone => tones[value] ?? "neutral";

/** Cor nunca é a única indicação: o badge sempre tem texto. */
export function StatusBadge({
  value,
  tone,
  className,
}: {
  value: string | null | undefined;
  tone?: Tone;
  className?: string;
}) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  const t = tone ?? statusTone(value);
  return (
    <span
      title={value}
      className={cn(
        "inline-flex h-5 items-center gap-1.5 rounded-md px-1.5 text-xs leading-none font-medium whitespace-nowrap ring-1 ring-inset",
        toneClass[t],
        className,
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", dotClass[t])} />
      {statusLabel(value)}
    </span>
  );
}
