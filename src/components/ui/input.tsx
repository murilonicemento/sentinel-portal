import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const field =
  "h-9 w-full rounded-md border border-input bg-surface px-3 text-sm shadow-xs placeholder:text-muted-foreground disabled:opacity-50 aria-invalid:border-red-600 dark:aria-invalid:border-red-400";

export const Input = ({ className, ...p }: ComponentProps<"input">) => (
  <input className={cn(field, className)} {...p} />
);

/** Select nativo: acessível por teclado e leitor de tela sem dependências. */
export const Select = ({ className, ...p }: ComponentProps<"select">) => (
  <select className={cn(field, "pr-8", className)} {...p} />
);

export const Label = ({ className, ...p }: ComponentProps<"label">) => (
  <label className={cn("text-xs font-medium text-muted-foreground", className)} {...p} />
);

export function Field({
  label,
  htmlFor,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  error?: string[];
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-36 flex-col gap-1", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error?.map((e) => (
        <p key={e} className="text-xs text-red-700 dark:text-red-300" role="alert">
          {e}
        </p>
      ))}
    </div>
  );
}
