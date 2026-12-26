import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

const field =
  "h-9 w-full min-w-0 rounded-md border border-input bg-surface px-3 text-sm text-foreground shadow-xs transition-[border-color,box-shadow] duration-150 outline-none placeholder:text-subtle-foreground hover:border-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-danger/15";

export const Input = ({ className, ...p }: ComponentProps<"input">) => (
  <input className={cn(field, className)} {...p} />
);

/** Select nativo: acessível por teclado e leitor de tela sem dependências. */
export const Select = ({ className, ...p }: ComponentProps<"select">) => (
  <select className={cn(field, "cursor-pointer pr-8", className)} {...p} />
);

export const Label = ({ className, ...p }: ComponentProps<"label">) => (
  <label className={cn("text-xs font-medium text-muted-foreground", className)} {...p} />
);

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  error?: string[];
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-36 flex-col gap-1.5 max-sm:w-full", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error?.length && <p className="text-xs text-subtle-foreground">{hint}</p>}
      {error?.map((e) => (
        <p key={e} className="text-xs text-danger" role="alert">
          {e}
        </p>
      ))}
    </div>
  );
}
