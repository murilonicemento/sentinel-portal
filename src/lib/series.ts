/** Ponto de uma série diária: chave YYYY-MM-DD (UTC). */
export interface DailyPoint {
  key: string;
  count: number;
}

const DAY = 86_400_000;

/** Completa com zero os dias sem dado entre `from` e `to` (UTC), para a série não pular dias. */
export function fillDailySeries(points: readonly DailyPoint[], from: Date, to: Date): DailyPoint[] {
  const byDay = new Map(points.map((p) => [p.key, p.count]));
  const out: DailyPoint[] = [];
  const start = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  for (let t = start; t <= to.getTime(); t += DAY) {
    const key = new Date(t).toISOString().slice(0, 10);
    out.push({ key, count: byDay.get(key) ?? 0 });
  }
  return out;
}

/** Ordena pela ordem de uma escala fixa (ex.: severidades); chaves fora dela vão para o fim. */
export function orderBy<T extends { key: string }>(items: readonly T[], scale: readonly string[]): T[] {
  const rank = (k: string) => {
    const i = scale.indexOf(k);
    return i < 0 ? scale.length : i;
  };
  return [...items].sort((a, b) => rank(a.key) - rank(b.key));
}
