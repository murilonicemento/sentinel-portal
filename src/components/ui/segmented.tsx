import { cn } from "@/lib/cn";

/** Escolha exclusiva entre poucas opções (período, visão): botões com aria-pressed num grupo rotulado. */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex rounded-md border bg-muted/60 p-0.5 shadow-xs", className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-7 cursor-pointer rounded-[5px] px-3 text-xs font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-200",
            o.value === value
              ? "bg-surface text-foreground shadow-xs ring-1 ring-border"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
