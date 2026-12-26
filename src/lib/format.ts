import { formatInTimeZone } from "date-fns-tz";

export const DEFAULT_TIME_ZONE = "America/Sao_Paulo";

const numberFmt = new Intl.NumberFormat("pt-BR");
const decimalFmt = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentFmt = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

/** Deslocamento do fuso para exibir junto do horário (ex.: "GMT-3"), igual em qualquer ICU. */
function zoneLabel(date: Date, timeZone: string) {
  const part = new Intl.DateTimeFormat("pt-BR", { timeZone, timeZoneName: "shortOffset" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName");
  return part?.value ?? timeZone;
}

function isValidZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** Instante ISO 8601 (UTC) exibido no fuso indicado, com o fuso visível. */
export function formatDateTime(
  iso: string | null | undefined,
  timeZone: string = DEFAULT_TIME_ZONE,
  { seconds = false, zone = true }: { seconds?: boolean; zone?: boolean } = {},
): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const tz = isValidZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE;
  const text = formatInTimeZone(date, tz, seconds ? "dd/MM/yyyy HH:mm:ss" : "dd/MM/yyyy HH:mm");
  return zone ? `${text} ${zoneLabel(date, tz)}` : text;
}

export const formatNumber = (n: number | null | undefined) => (n == null ? "—" : numberFmt.format(n));

/** Pontuações de risco vão de 0 a 1: duas casas. */
export const formatScore = (n: number | null | undefined) => (n == null ? "—" : decimalFmt.format(n));

export const formatDecimal = formatScore;

/** Fração (0 a 1) como percentual. */
export const formatRatio = (n: number | null | undefined) => (n == null ? "—" : percentFmt.format(n));

/** Percentual que já vem de 0 a 100. */
export const formatPercent = (n: number | null | undefined) =>
  n == null ? "—" : `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(n)}%`;

export const formatCoordinate = (n: number | null | undefined) =>
  n == null ? "—" : new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 }).format(n);

export const shortId = (id: string | null | undefined) => (id ? id.slice(0, 8) : "—");

/** Valor de um <input type="datetime-local"> (hora local do navegador) para ISO UTC. */
export function localInputToIso(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** ISO UTC para o valor de um <input type="datetime-local">. */
export function isoToLocalInput(iso: string | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
