import { shortId } from "@/lib/format";
import { CopyButton } from "./CopyButton";
import { Tooltip } from "./ui/tooltip";

/** Os 8 primeiros caracteres, com o id completo no tooltip e um botão de copiar. */
export function ShortId({ id }: { id: string | null | undefined }) {
  if (!id) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-0.5">
      <Tooltip content={id} mono>
        <span tabIndex={0} className="font-mono text-xs">
          {shortId(id)}
        </span>
      </Tooltip>
      <CopyButton value={id} label="Copiar id" />
    </span>
  );
}
