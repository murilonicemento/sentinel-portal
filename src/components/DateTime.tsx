import { DEFAULT_TIME_ZONE, formatDateTime } from "@/lib/format";

export function DateTime({
  value,
  timeZone = DEFAULT_TIME_ZONE,
  seconds,
}: {
  value: string | null | undefined;
  timeZone?: string;
  seconds?: boolean;
}) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  return (
    <time dateTime={value} title={`${value} (UTC)`} className="whitespace-nowrap tabular-nums">
      {formatDateTime(value, timeZone, { seconds })}
    </time>
  );
}
