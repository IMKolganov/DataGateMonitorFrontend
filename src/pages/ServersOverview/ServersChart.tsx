import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import type { AvailabilityCheckDtoAvailabilityOverviewDayDto } from "../../api/orval/model";

/** Fixed px height, as in OverviewChart: a percentage height can measure as 0. */
const CHART_PX = 280;

// Checked for colour-blind separation on both the light and the dark surface.
const SERIES = [
  { key: "serversCreated", name: "Created", color: "#3987e5" },
  { key: "blocked", name: "Blocked", color: "#d95926" },
  { key: "incidents", name: "Outages", color: "#199e70" },
] as const;

const axisTick = { fill: "#8b949e", fontSize: 12 };

export default function ServersChart({ days }: { days: AvailabilityCheckDtoAvailabilityOverviewDayDto[] }) {
  return (
    <figure className="server-report-panel" aria-label="Servers per day">
      <figcaption>Servers per day (UTC)</figcaption>
      <ResponsiveContainer width="100%" height={CHART_PX}>
        <BarChart data={days} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid stroke="var(--border-color)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" stroke="#8b949e" tick={axisTick} tickFormatter={(d) => String(d).slice(5)} />
          <YAxis stroke="#8b949e" tick={axisTick} allowDecimals={false} width={40} />
          <Tooltip
            cursor={{ fill: "var(--border-color)", opacity: 0.3 }}
            contentStyle={{ background: "var(--bg-body)", border: "1px solid var(--border-color)", borderRadius: 8 }}
            labelStyle={{ color: "var(--text-secondary)" }}
            itemStyle={{ color: "var(--text-secondary)" }}
          />
          <Legend
            iconType="square"
            itemSorter={null}
            iconSize={10}
            formatter={(value) => <span style={{ color: "var(--text-secondary)" }}>{value}</span>}
          />
          {SERIES.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={24} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
