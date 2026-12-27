/** JSON de sistemas externos: sempre como texto, recolhido por padrão (guia, seção 13). */
export function JsonView({
  value,
  summary = "JSON",
  open = false,
}: {
  value: unknown;
  summary?: string;
  open?: boolean;
}) {
  const text = value === undefined ? "—" : JSON.stringify(value, null, 2);
  return (
    <details open={open} className="animate-disclosure rounded-md border bg-muted/50 text-xs">
      <summary className="cursor-pointer px-3 py-2 font-medium select-none">{summary}</summary>
      <pre className="max-h-96 overflow-auto border-t px-3 py-2 font-mono whitespace-pre-wrap break-all">
        {text}
      </pre>
    </details>
  );
}
