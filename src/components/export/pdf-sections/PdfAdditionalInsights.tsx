import { PdfSectionWrapper } from "./PdfSectionWrapper";
import { fmtNum } from "@/utils/formatters";
import type {
  PdfBotStat,
  PdfChartEntry,
  PdfDynamicChart,
} from "@/hooks/usePdfReportData";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Cell,
  ResponsiveContainer,
} from "recharts";

const COLORS = [
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#10b981",
  "#f59e0b",
  "#06b6d4",
  "#f43f5e",
  "#84cc16",
  "#a855f7",
  "#14b8a6",
];

interface PdfAdditionalInsightsProps {
  botStats: PdfBotStat[] | null;
  attemptsData: PdfChartEntry[];
  dynamicChartData: PdfDynamicChart[];
  pageNumber: number;
  totalPages: number;
}

export function PdfAdditionalInsights({
  botStats,
  attemptsData,
  dynamicChartData,
  pageNumber,
  totalPages,
}: PdfAdditionalInsightsProps) {
  return (
    <PdfSectionWrapper pageNumber={pageNumber} totalPages={totalPages}>
      <h2 className="text-xl font-semibold mb-5 text-slate-800">
        Additional Insights
      </h2>

      {/* Bot Phone Performance */}
      {botStats && botStats.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-bold text-slate-700 mb-3">
            Bot Phone Performance
          </h3>
          <div className="rounded-lg border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="px-4 py-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Bot Phone
                  </th>
                  <th className="px-4 py-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                    Attempts
                  </th>
                  <th className="px-4 py-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                    Answered
                  </th>
                  <th className="px-4 py-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                    Connectivity %
                  </th>
                </tr>
              </thead>
              <tbody>
                {botStats.map((stat, i) => (
                  <tr
                    key={i}
                    className={i % 2 === 0 ? "bg-white" : "bg-slate-50"}
                  >
                    <td className="px-4 py-2 text-xs font-medium text-slate-900">
                      {stat.botNum}
                    </td>
                    <td className="px-4 py-2 text-xs text-right font-mono text-slate-900">
                      {fmtNum(stat.attempts)}
                    </td>
                    <td className="px-4 py-2 text-xs text-right font-mono text-slate-900">
                      {fmtNum(stat.answered)}
                    </td>
                    <td className="px-4 py-2 text-xs text-right font-mono text-slate-900">
                      {stat.connectivity.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Attempts Distribution */}
      {attemptsData.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-bold text-slate-700 mb-3">
            Attempts / Redials Distribution
          </h3>
          <div
            className="rounded-lg bg-slate-50 border border-slate-200 p-4"
            style={{ height: Math.max(160, attemptsData.length * 28 + 40) }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={attemptsData}
                layout="vertical"
                margin={{ left: 0, right: 10 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  type="number"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={{ stroke: "#e2e8f0" }}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={100}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={{ stroke: "#e2e8f0" }}
                />
                <Bar
                  dataKey="value"
                  radius={[0, 4, 4, 0]}
                  isAnimationActive={false}
                >
                  {attemptsData.map((_entry, index) => (
                    <Cell
                      key={`att-${index}`}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Dynamic Charts */}
      {dynamicChartData.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-slate-700 mb-3">
            Custom Charts
          </h3>
          <div className="grid grid-cols-2 gap-4">
            {dynamicChartData.map((chart, ci) => (
              <DynamicChartBlock key={ci} chart={chart} />
            ))}
          </div>
        </div>
      )}
    </PdfSectionWrapper>
  );
}

function DynamicChartBlock({ chart }: { chart: PdfDynamicChart }) {
  if (chart.entries.length === 0) {
    return (
      <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
        <h4 className="text-xs font-bold text-slate-700 mb-2">
          {chart.title}
        </h4>
        <p className="text-xs text-slate-500">(no data)</p>
      </div>
    );
  }

  // Render as table for simplicity and reliability in PDF
  return (
    <div className="rounded-lg border border-slate-200 overflow-hidden">
      <div className="bg-slate-100 px-3 py-2">
        <h4 className="text-xs font-bold text-slate-700">{chart.title}</h4>
        <span className="text-[10px] text-slate-500">
          {chart.column} · {chart.metric}
        </span>
      </div>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-slate-50">
            <th className="px-3 py-1.5 text-[10px] font-bold text-slate-500 uppercase">
              Value
            </th>
            <th className="px-3 py-1.5 text-[10px] font-bold text-slate-500 uppercase text-right">
              {chart.metric === "PERCENTAGE" ? "%" : "Count"}
            </th>
          </tr>
        </thead>
        <tbody>
          {chart.entries.slice(0, 8).map((entry, i) => (
            <tr
              key={i}
              className={i % 2 === 0 ? "bg-white" : "bg-slate-50"}
            >
              <td className="px-3 py-1.5 text-[10px] font-medium text-slate-900">
                {entry.name}
              </td>
              <td className="px-3 py-1.5 text-[10px] text-right font-mono text-slate-900">
                {chart.metric === "PERCENTAGE"
                  ? entry.value.toFixed(1) + "%"
                  : fmtNum(entry.value)}
              </td>
            </tr>
          ))}
          {chart.entries.length > 8 && (
            <tr className="bg-white">
              <td
                colSpan={2}
                className="px-3 py-1.5 text-[10px] text-slate-400 text-center"
              >
                +{chart.entries.length - 8} more
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
