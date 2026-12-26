export const SCENARIO_KEY = "sentinel-mock:scenario";
export type Scenario = "normal" | "slow" | "flaky" | "empty";

/** Cenário escolhido na tela de login falsa ou no seletor do canto da tela. */
export function scenario(): Scenario {
  const v = typeof localStorage !== "undefined" ? localStorage.getItem(SCENARIO_KEY) : null;
  return v === "slow" || v === "flaky" || v === "empty" ? v : "normal";
}
