/** Rótulos em pt-BR dos valores que vêm em inglês da API. Valor desconhecido aparece como veio. */
const EVENT_TYPES: Record<string, string> = {
  Flood: "Inundação",
  Landslide: "Deslizamento",
  Wildfire: "Incêndio florestal",
  Earthquake: "Terremoto",
  Rainfall: "Chuva intensa",
  Drought: "Estiagem",
  Storm: "Tempestade",
  Heatwave: "Onda de calor",
};

const DOMAINS: Record<string, string> = {
  Climatic: "Climático",
  Disaster: "Desastre",
  Sensor: "Sensor",
};

const normalize = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();

/** "Wildfire", "WILDFIRE" e "wildfire" viram "Incêndio florestal". */
export const eventTypeLabel = (value: string | null | undefined) =>
  value ? (EVENT_TYPES[value] ?? EVENT_TYPES[normalize(value)] ?? value) : "—";

export const domainLabel = (value: string | null | undefined) =>
  value ? (DOMAINS[value] ?? DOMAINS[normalize(value)] ?? value) : "—";

/** Variação percentual entre dois períodos; `null` quando não há base de comparação. */
export function percentChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}
