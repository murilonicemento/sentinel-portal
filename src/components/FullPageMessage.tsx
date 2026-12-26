import { Loader2 } from "lucide-react";
import { Button } from "./ui/button";

export function FullPageMessage({
  title,
  description,
  loading,
  action,
  children,
}: {
  title: string;
  description?: string;
  loading?: boolean;
  action?: { label: string; onClick: () => void };
  children?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-full items-center justify-center p-6">
      <div
        className="w-full max-w-md rounded-lg border bg-surface p-8 text-center shadow-sm"
        role={loading ? "status" : undefined}
      >
        {loading && <Loader2 className="mx-auto mb-4 size-6 animate-spin text-primary" aria-hidden />}
        <h1 className="text-lg font-semibold">{title}</h1>
        {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
        {children}
        {action && (
          <Button className="mt-6" onClick={action.onClick}>
            {action.label}
          </Button>
        )}
      </div>
    </main>
  );
}
