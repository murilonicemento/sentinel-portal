import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Painel lateral (detalhes de evento, de registro de auditoria; menu no celular com side="left"). */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  side = "right",
  hideHeader,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  side?: "left" | "right";
  /** O título continua para leitores de tela; só some da tela. */
  hideHeader?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/40 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in backdrop-blur-[1px]" />
        <D.Content
          className={cn(
            "fixed inset-y-0 z-50 flex w-full flex-col bg-surface shadow-[var(--shadow-overlay)] focus:outline-none",
            side === "right"
              ? "right-0 max-w-xl border-l data-[state=closed]:animate-exit-right data-[state=open]:animate-enter-right"
              : "left-0 max-w-72 border-r data-[state=closed]:animate-exit-left data-[state=open]:animate-enter-left",
            className,
          )}
        >
          <div
            className={cn(
              "flex items-start justify-between gap-4 border-b px-5 py-4",
              hideHeader && "sr-only",
            )}
          >
            <div className="min-w-0">
              <D.Title className="text-base font-semibold tracking-tight">{title}</D.Title>
              {description ? (
                <D.Description className="mt-0.5 text-xs text-muted-foreground">{description}</D.Description>
              ) : (
                <D.Description className="sr-only">{title}</D.Description>
              )}
            </div>
            <D.Close
              className="-mr-1 cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Fechar"
            >
              <X className="size-4" />
            </D.Close>
          </div>
          <div className={cn("flex-1 overflow-y-auto", hideHeader ? "" : "p-5")}>{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
