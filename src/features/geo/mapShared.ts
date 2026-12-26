/** Rampa sequencial (azul) para o número de alertas disparados na região. */
export const REGION_RAMP = [
  { min: 0, label: "0", color: "#cce3fd" },
  { min: 1, label: "1", color: "#84b9f3" },
  { min: 2, label: "2–4", color: "#338ced" },
  { min: 5, label: "5+", color: "#1757ac" },
] as const;

export type DrawMode = "inspect" | "radius" | "polygon";
