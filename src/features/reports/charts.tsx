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
import type { MetricCount } from "@/api/reporting";
import { EmptyState } from "@/components/states";
import { formatNumber } from "@/lib/format";

/** Paleta categórica validada, em ordem fixa (nunca reciclada). */
export const SERIES = [
  "#257de0",
  "#f47230",
  "#00b894",
  "#f2a600",
  "#ee7fac",
  "#008a17",
  "#6a4ce2",
  "#ec4647",
];
const AXIS = { fontSize: 11, fill: "#5c6370" };
const GRID = "#e2e5e9";

const tooltipStyle = {
  contentStyle: { borderRadius: 6, border: "1px solid #e2e5e9", fontSize: 12 },
  formatter: (v: unknown) => formatNumber(Number(v)),
} as const;

/** Tabela equivalente ao gráfico (acessibilidade e leitura exata). */
function DataTableView({ data, keyLabel }: { data: MetricCount[]; keyLabel: string }) {
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-muted-foreground select-none">Ver como tabela</summary>
      <table className="mt-2 w-full">
        <thead className="text-muted-foreground">
          <tr>
            <th className="py-1 text-left font-medium">{keyLabel}</th>
            <th className="py-1 text-right font-medium">Quantidade</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key} className="border-t">
              <td className="py-1">{d.key}</td>
              <td className="py-1 text-right tabular-nums">{formatNumber(d.count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function TimeSeriesChart({ data }: { data: MetricCount[] }) {
  if (data.length === 0) return <EmptyState message="Sem dados no período." />;
  const sorted = [...data].sort((a, b) => a.key.localeCompare(b.key));
  const fmtDay = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(k) ? `${k.slice(8, 10)}/${k.slice(5, 7)}` : k);
  return (
    <figure>
      <div className="h-64" role="img" aria-label="Eventos por dia (UTC)">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sorted} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis
              dataKey="key"
              tickFormatter={fmtDay}
              tick={AXIS}
              tickLine={false}
              axisLine={{ stroke: GRID }}
              minTickGap={16}
            />
            <YAxis
              tick={AXIS}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              width={40}
              tickFormatter={(v) => formatNumber(v)}
            />
            <Tooltip
              {...tooltipStyle}
              labelFormatter={(k) => `Dia ${fmtDay(String(k))} (UTC)`}
              cursor={{ stroke: "#5c6370", strokeDasharray: "3 3" }}
            />
            <Area
              type="monotone"
              dataKey="count"
              name="Quantidade"
              stroke={SERIES[0]}
              strokeWidth={2}
              fill={SERIES[0]}
              fillOpacity={0.12}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }}
              dot={sorted.length <= 1 ? { r: 4 } : false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <DataTableView data={sorted} keyLabel="Dia (UTC)" />
    </figure>
  );
}

export function CountBarChart({ data, label }: { data: MetricCount[]; label: string }) {
  if (data.length === 0) return <EmptyState message="Sem dados no período." />;
  const sorted = [...data].sort((a, b) => b.count - a.count);
  return (
    <figure>
      <div style={{ height: Math.max(sorted.length * 32 + 24, 96) }} role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={sorted}
            layout="vertical"
            margin={{ top: 0, right: 40, bottom: 0, left: 0 }}
            barCategoryGap={2}
          >
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="key" tick={AXIS} tickLine={false} axisLine={false} width={120} />
            <Tooltip {...tooltipStyle} cursor={{ fill: "#f1f3f5" }} />
            <Bar
              dataKey="count"
              name="Quantidade"
              fill={SERIES[0]}
              radius={[0, 4, 4, 0]}
              maxBarSize={20}
              label={{
                position: "right",
                fontSize: 11,
                fill: "#191919",
                formatter: (v: unknown) => formatNumber(Number(v)),
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTableView data={sorted} keyLabel={label} />
    </figure>
  );
}

/** Pizza dos canais: até 7 fatias com cor própria; o resto vira "Outros". */
export function ShareChart({ data, label }: { data: MetricCount[]; label: string }) {
  if (data.length === 0) return <EmptyState message="Sem dados no período." />;
  const sorted = [...data].sort((a, b) => a.key.localeCompare(b.key));
  const slices =
    sorted.length > 8
      ? [...sorted.slice(0, 7), { key: "Outros", count: sorted.slice(7).reduce((s, d) => s + d.count, 0) }]
      : sorted;
  const total = slices.reduce((s, d) => s + d.count, 0);
  return (
    <figure>
      <div className="h-64" role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="count"
              nameKey="key"
              innerRadius="55%"
              outerRadius="85%"
              paddingAngle={1}
              stroke="#fff"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {slices.map((d, i) => (
                <Cell key={d.key} fill={SERIES[i % SERIES.length]} />
              ))}
            </Pie>
            <Tooltip
              {...tooltipStyle}
              formatter={(v: unknown) =>
                `${formatNumber(Number(v))} (${total ? Math.round((Number(v) / total) * 100) : 0}%)`
              }
            />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: "#191919" }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <DataTableView data={sorted} keyLabel={label} />
    </figure>
  );
}
