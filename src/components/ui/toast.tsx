import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";

/**
 * Toasts de confirmação (copiado, download iniciado) e de falha de uma ação. Sem dependência: uma
 * fila em módulo e uma região `aria-live` que os leitores de tela anunciam.
 */
export type ToastTone = "success" | "error" | "info";
interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
  /** Saindo: fica na tela o tempo da animação de saída e então some. */
  leaving?: boolean;
}

/** Duração de --animate-exit-down. */
const EXIT_MS = 140;

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function dismissToast(id: number) {
  if (!items.some((t) => t.id === id && !t.leaving)) return;
  items = items.map((t) => (t.id === id ? { ...t, leaving: true } : t));
  emit();
  setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, EXIT_MS);
}

export function toast(
  title: string,
  options: { tone?: ToastTone; description?: string; duration?: number } = {},
) {
  const id = nextId++;
  // No máximo 3 na tela: o mais antigo sai.
  items = [
    ...items.slice(-2),
    { id, tone: options.tone ?? "success", title, description: options.description },
  ];
  emit();
  setTimeout(() => dismissToast(id), options.duration ?? (options.tone === "error" ? 7000 : 3500));
  return id;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const ICON = { success: CircleCheck, error: CircleAlert, info: Info } as const;
const ICON_CLASS = { success: "text-success", error: "text-danger", info: "text-muted-foreground" } as const;

export function Toaster() {
  const list = useSyncExternalStore(
    subscribe,
    () => items,
    () => items,
  );
  return (
    <div
      aria-live="polite"
      aria-relevant="additions"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end"
    >
      {list.map((t) => {
        const Icon = ICON[t.tone];
        return (
          <div
            key={t.id}
            role={t.tone === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border bg-surface p-3 text-sm shadow-[var(--shadow-overlay)]",
              t.leaving ? "animate-exit-down" : "animate-enter-up",
            )}
          >
            <Icon className={cn("mt-0.5 size-4 shrink-0", ICON_CLASS[t.tone])} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs break-words text-muted-foreground">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Fechar aviso"
              className="-m-1 cursor-pointer rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
