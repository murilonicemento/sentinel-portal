import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { toast } from "./ui/toast";

export function CopyButton({
  value,
  label = "Copiar",
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={copied ? "Copiado" : label}
      title={copied ? "Copiado" : label}
      className={cn(
        "inline-flex cursor-pointer rounded p-1 text-subtle-foreground transition-colors hover:bg-muted hover:text-foreground",
        copied && "text-success hover:text-success",
        className,
      )}
      onClick={(e) => {
        e.stopPropagation();
        if (!navigator.clipboard) {
          toast("Não foi possível copiar", {
            tone: "error",
            description: "O navegador bloqueou a área de transferência.",
          });
          return;
        }
        navigator.clipboard.writeText(value).then(
          () => {
            setCopied(true);
            toast("Copiado para a área de transferência");
            setTimeout(() => setCopied(false), 1500);
          },
          () => toast("Não foi possível copiar", { tone: "error" }),
        );
      }}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </button>
  );
}
