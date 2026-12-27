import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { MetricCount } from "@/api/reporting";
import { EmptyState } from "./states";
import { formatNumber } from "@/lib/format";

/**
 * Paleta categórica validada (claro e escuro), em ordem fixa: nunca reciclada. As cores vêm dos tokens
 * `--color-series-N`, então o gráfico troca com o tema sem re-renderizar.
 */
export const SERIES = Array.from({ length: 8 }, (_, i) => `var(--color-series-${i + 1})`);

const AXIS_TICK = { fontSize: 11, fill: "var(--color-muted-foreground)" };
const GRID = "var(--color-border)";

const tooltipProps = {
  contentStyle: {
    borderRadius: 6,
    border: "1px solid var(--color-border)",
    background: "var(--color-surface)",
    color: "var(--color-foreground)",
    fontSize: 12,
  },
  itemStyle: { color: "var(--color-foreground)" },
  labelStyle: { color: "var(--color-muted-foreground)", marginBottom: 2 },
} as const;

type Format = (n: number) => string;

/** Movimento reduzido no sistema: o Recharts anima em JS, então a regra do CSS não o alcança. */
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (onChange: () => void) => {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const reducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(REDUCED_MOTION).matches;

/** Entrada curta dos gráficos (e na troca de dados, como 7 → 30 dias); nada com movimento reduzido. */
function useChartMotion() {
  const reduced = useSyncExternalStore(subscribeMotion, reducedMotion, () => true);
  return { isAnimationActive: !reduced, animationDuration: 550, animationEasing: "ease-out" } as const;
}

/** Largura do contêiner, para os rótulos das barras não espremerem o gráfico em telas estreitas. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Tabela equivalente ao gráfico (leitura exata e leitores de tela). */
function TableView({
  data,
  keyLabel,
  valueLabel,
  format,
  formatKey = (k) => k,
}: {
  data: MetricCount[];
  keyLabel: string;
  valueLabel: string;
  format: Format;
  formatKey?: (k: string) => string;
}) {
  return (
    <details className="mt-2 animate-disclosure text-xs">
      <summary className="cursor-pointer text-muted-foreground select-none">Ver como tabela</summary>
      <table className="mt-2 w-full">
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className="py-1 text-left font-medium">
              {keyLabel}
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              {valueLabel}
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key} className="border-t">
              <td className="py-1">{formatKey(d.key)}</td>
              <td className="py-1 text-right tabular-nums">{format(d.count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

const fmtDay = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(k) ? `${k.slice(8, 10)}/${k.slice(5, 7)}` : k);

/** Série diária (chaves YYYY-MM-DD, UTC) em área, com cursor e tooltip. */
export function TimeSeriesChart({
  data,
  label = "Eventos por dia (UTC)",
  valueLabel = "Eventos",
  height = 256,
}: {
  data: MetricCount[];
  label?: string;
  valueLabel?: string;
  height?: number;
}) {
  const motion = useChartMotion();
  if (data.length === 0 || data.every((d) => d.count === 0))
    return <EmptyState message="Sem dados no período." />;
  const sorted = [...data].sort((a, b) => a.key.localeCompare(b.key));
  return (
    <figure>
      <div style={{ height }} role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sorted} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis
              dataKey="key"
              tickFormatter={fmtDay}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: GRID }}
              minTickGap={16}
            />
            <YAxis
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              width={40}
              tickFormatter={(v: number) => formatNumber(v)}
            />
            <Tooltip
              {...tooltipProps}
              formatter={(v: unknown) => formatNumber(Number(v))}
              labelFormatter={(k) => `Dia ${fmtDay(String(k))} (UTC)`}
              cursor={{ stroke: "var(--color-muted-foreground)", strokeDasharray: "3 3" }}
            />
            <Area
              type="monotone"
              dataKey="count"
              name={valueLabel}
              stroke={SERIES[0]}
              strokeWidth={2}
              fill={SERIES[0]}
              fillOpacity={0.14}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-surface)" }}
              dot={sorted.length <= 1 ? { r: 4 } : false}
              {...motion}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <TableView
        data={sorted}
        keyLabel="Dia (UTC)"
        valueLabel={valueLabel}
        format={formatNumber}
        formatKey={fmtDay}
      />
    </figure>
  );
}

/**
 * Barras horizontais de uma série só (cor da série 1), com o valor ao lado de cada barra.
 * `order`: "desc" ordena pelo valor; "given" mantém a ordem recebida (escalas ordinais).
 */
export function CountBarChart({
  data,
  label,
  keyLabel = label,
  valueLabel = "Quantidade",
  order = "desc",
  format = formatNumber,
  domainMax,
  maxItems,
  categoryWidth = 120,
}: {
  data: MetricCount[];
  label: string;
  keyLabel?: string;
  valueLabel?: string;
  order?: "desc" | "given";
  format?: Format;
  /** Fixa o fim do eixo (ex.: 100 para percentuais). */
  domainMax?: number;
  maxItems?: number;
  categoryWidth?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const motion = useChartMotion();
  if (data.length === 0) return <EmptyState message="Sem dados no período." />;
  const sorted = order === "desc" ? [...data].sort((a, b) => b.count - a.count) : data;
  const shown = maxItems ? sorted.slice(0, maxItems) : sorted;
  // No máximo 38% da largura para os rótulos: o resto é das barras.
  const labelWidth = width ? Math.min(categoryWidth, Math.max(72, width * 0.38)) : categoryWidth;
  return (
    <figure>
      <div ref={ref} style={{ height: Math.max(shown.length * 32 + 8, 72) }} role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={shown}
            layout="vertical"
            margin={{ top: 0, right: 48, bottom: 0, left: 0 }}
            barCategoryGap={2}
          >
            <XAxis type="number" hide allowDecimals={false} domain={[0, domainMax ?? "auto"]} />
            <YAxis
              type="category"
              dataKey="key"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={labelWidth}
            />
            <Tooltip
              {...tooltipProps}
              formatter={(v: unknown) => format(Number(v))}
              cursor={{ fill: "var(--color-muted)" }}
            />
            <Bar
              dataKey="count"
              name={valueLabel}
              fill={SERIES[0]}
              radius={[0, 4, 4, 0]}
              maxBarSize={20}
              {...motion}
              label={{
                position: "right",
                fontSize: 11,
                fill: "var(--color-foreground)",
                formatter: (v: unknown) => format(Number(v)),
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {maxItems && sorted.length > maxItems && (
        <p className="mt-1 text-xs text-muted-foreground">
          Os {maxItems} maiores de {formatNumber(sorted.length)}; todos na tabela.
        </p>
      )}
      <TableView data={sorted} keyLabel={keyLabel} valueLabel={valueLabel} format={format} />
    </figure>
  );
}

/**
 * Rosca de participação. A cor segue a entidade: com `colorOrder`, cada chave tem a cor da sua posição
 * nessa lista fixa (um filtro não repinta as outras). Acima de 8 chaves, o resto vira "Outros".
 */
export function ShareChart({
  data,
  label,
  keyLabel = label,
  colorOrder,
}: {
  data: MetricCount[];
  label: string;
  keyLabel?: string;
  colorOrder?: readonly string[];
}) {
  const motion = useChartMotion();
  const nonZero = data.filter((d) => d.count > 0);
  if (nonZero.length === 0) return <EmptyState message="Sem dados no período." />;
  const sorted = colorOrder
    ? [...nonZero].sort((a, b) => rank(colorOrder, a.key) - rank(colorOrder, b.key))
    : [...nonZero].sort((a, b) => a.key.localeCompare(b.key));
  const slices =
    sorted.length > 8
      ? [...sorted.slice(0, 7), { key: "Outros", count: sorted.slice(7).reduce((s, d) => s + d.count, 0) }]
      : sorted;
  const total = slices.reduce((s, d) => s + d.count, 0);
  const colorOf = (key: string, i: number) => {
    const at = colorOrder ? colorOrder.indexOf(key) : -1;
    return SERIES[at >= 0 && at < SERIES.length ? at : i] ?? SERIES[7];
  };
  const pct = (n: number) => `${total ? Math.round((n / total) * 100) : 0}%`;
  return (
    <figure>
      <div className="h-64" role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="count"
              nameKey="key"
              innerRadius="58%"
              outerRadius="85%"
              paddingAngle={1}
              stroke="var(--color-surface)"
              strokeWidth={2}
              {...motion}
            >
              {slices.map((d, i) => (
                <Cell key={d.key} fill={colorOf(d.key, i)} />
              ))}
            </Pie>
            <Tooltip
              {...tooltipProps}
              formatter={(v: unknown) => `${formatNumber(Number(v))} (${pct(Number(v))})`}
            />
            <Legend
              iconType="circle"
              wrapperStyle={{ fontSize: 12 }}
              formatter={(value: string) => <span className="text-foreground">{value}</span>}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <TableView data={slices} keyLabel={keyLabel} valueLabel="Quantidade" format={formatNumber} />
    </figure>
  );
}

const rank = (order: readonly string[], key: string) => {
  const i = order.indexOf(key);
  return i < 0 ? order.length : i;
};
