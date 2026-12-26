import { AlertTriangle, Inbox, Lock, SearchX } from "lucide-react";
import { describeError, isApiError } from "@/api/errors";
import { CopyButton } from "./CopyButton";
import { Button } from "./ui/button";
import { cn } from "@/lib/cn";

export function EmptyState({ message, className }: { message: string; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground",
        className,
      )}
    >
      <Inbox className="size-6" aria-hidden />
      <p>{message}</p>
    </div>
  );
}

/** Mensagem, traceId copiável e "Tentar de novo" quando faz sentido (guia, seção 10.11). */
export function ErrorState({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  const { title, description, retryable } = describeError(error);
  const status = isApiError(error) ? error.status : undefined;
  const traceId = isApiError(error) ? error.traceId : undefined;
  const Icon = status === 403 ? Lock : status === 404 ? SearchX : AlertTriangle;
  return (
    <div role="alert" className={cn("flex flex-col items-center gap-2 py-8 text-center text-sm", className)}>
      <Icon
        className={cn(
          "size-6",
          status === 403 || status === 404 ? "text-muted-foreground" : "text-red-600 dark:text-red-400",
        )}
        aria-hidden
      />
      <p className="font-medium">{title}</p>
      {description && description !== title && (
        <p className="max-w-prose text-muted-foreground">{description}</p>
      )}
      {traceId && (
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          traceId: <code className="font-mono">{traceId}</code>
          <CopyButton value={traceId} label="Copiar traceId" />
        </p>
      )}
      {retryable && onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-2">
          Tentar de novo
        </Button>
      )}
    </div>
  );
}

/** Erros de campo de um 400 (`errors`), para mostrar junto aos filtros. */
export function fieldErrors(error: unknown, field: string): string[] | undefined {
  if (!isApiError(error) || error.status !== 400 || !error.fieldErrors) return undefined;
  const key = Object.keys(error.fieldErrors).find((k) => k.toLowerCase() === field.toLowerCase());
  return key ? error.fieldErrors[key] : undefined;
}
