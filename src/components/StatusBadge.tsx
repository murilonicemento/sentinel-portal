import { cn } from "@/lib/cn";

export type Tone = "success" | "warning" | "serious" | "danger" | "info" | "neutral";

const toneClass: Record<Tone, string> = {
  success: "bg-emerald-50 text-emerald-800 ring-emerald-600/30",
  warning: "bg-amber-50 text-amber-900 ring-amber-600/40",
  serious: "bg-orange-50 text-orange-900 ring-orange-600/40",
  danger: "bg-red-50 text-red-800 ring-red-600/30",
  info: "bg-sky-50 text-sky-800 ring-sky-600/30",
  neutral: "bg-slate-100 text-slate-700 ring-slate-500/30",
};

const dotClass: Record<Tone, string> = {
  success: "bg-emerald-600",
  warning: "bg-amber-500",
  serious: "bg-orange-600",
  danger: "bg-red-600",
  info: "bg-sky-600",
  neutral: "bg-slate-500",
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
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        toneClass[t],
        className,
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", dotClass[t])} />
      {statusLabel(value)}
    </span>
  );
}
