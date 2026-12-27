import * as T from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export const TooltipProvider = T.Provider;

export function Tooltip({
  content,
  children,
  mono,
  side,
  contentClassName,
}: {
  content: ReactNode;
  children: ReactNode;
  /** Ids e hashes: fonte mono e quebra em qualquer ponto. */
  mono?: boolean;
  side?: "top" | "right" | "bottom" | "left";
  contentClassName?: string;
}) {
  return (
    <T.Root delayDuration={250}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={6}
          className={cn(
            "z-50 max-w-sm origin-(--radix-tooltip-content-transform-origin) animate-pop-in rounded-md data-[state=closed]:animate-fade-out bg-foreground px-2 py-1 text-xs text-background shadow-[var(--shadow-overlay)]",
            mono && "font-mono break-all",
            contentClassName,
          )}
        >
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
