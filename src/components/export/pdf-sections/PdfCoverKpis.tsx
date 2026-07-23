import { PdfSectionWrapper } from "./PdfSectionWrapper";
import { fmtNum } from "@/utils/formatters";
import type { PdfKpi, PdfBestTime, PdfHourlyChartData } from "@/hooks/usePdfReportData";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

const AREA_COLORS = [
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#10b981",
  "#f59e0b",
];

interface PdfCoverKpisProps {
  kpis: PdfKpi[];
  bestTimes: PdfBestTime[] | null;
  hourlyChartData: PdfHourlyChartData;
  hourlyChartMode: "aggregate" | "timeline";
  activeFiltersSummary: string[];
  companyName: string;
  pageNumber: number;
  totalPages: number;
}

export function PdfCoverKpis({
  kpis,
  bestTimes,
  hourlyChartData,
  hourlyChartMode,
  activeFiltersSummary,
  companyName,
  pageNumber,
  totalPages,
}: PdfCoverKpisProps) {
  const chartEntries =
    hourlyChartMode === "aggregate"
      ? hourlyChartData.aggregate
      : hourlyChartData.timeline;
  const hasHourlyChart = chartEntries.length > 0;
  return (
    <PdfSectionWrapper pageNumber={pageNumber} totalPages={totalPages}>
      {/* Header */}
      <div className="border-b border-slate-200 pb-4 mb-6">
        <h1 className="text-3xl font-bold text-slate-900">
          Voicebot Analytics Report
        </h1>
        {companyName && (
          <p className="text-lg font-semibold text-slate-700 mt-1">
            {companyName}
          </p>
        )}
        <p className="mt-2 text-slate-500 text-sm">
          Generated on {new Date().toLocaleDateString()}
        </p>
      </div>

      {/* Active Filters */}
      {activeFiltersSummary.length > 0 && (
        <div className="mb-6">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
            Active Filters
          </h3>
          <div className="flex flex-wrap gap-2">
            {activeFiltersSummary.map((pill, i) => (
              <span
                key={i}
                className="inline-block px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200"
              >
                {pill}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-4 text-slate-800">
          Key Performance Indicators
        </h2>
        {kpis.length > 0 ? (
          <div className="grid grid-cols-4 gap-3">
            {kpis.map((kpi, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-slate-50 border border-slate-200"
              >
                <p className="text-[11px] text-slate-500 font-medium leading-tight">
                  {kpi.label}
                </p>
                <p className="text-lg font-bold mt-1 text-slate-900 leading-tight">
                  {kpi.value}
                </p>
                {kpi.sub && (
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {kpi.sub}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-500 text-sm">(no data)</p>
        )}
      </div>

      {/* Best Times to Call */}
      {bestTimes && bestTimes.length > 0 && (
        <div className="mb-6">
          <h2 className="text-xl font-semibold mb-4 text-slate-800">
            Best Times to Call
          </h2>
          <div className="grid grid-cols-3 gap-4">
            {bestTimes.map((t, i) => {
              const medal =
                i === 0
                  ? "text-amber-500"
                  : i === 1
                    ? "text-zinc-400"
                    : "text-amber-700";
              return (
                <div
                  key={t.hour}
                  className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-center"
                >
                  <span className={`text-2xl font-bold ${medal}`}>
                    #{i + 1}
                  </span>
                  <p className="text-base font-semibold text-slate-900 mt-1">
                    {t.label}
                  </p>
                  <p className="text-sm text-slate-600">
                    {t.rate.toFixed(1)}% connectivity
                  </p>
                  <p className="text-xs text-slate-400">
                    ({fmtNum(t.connected)}/{fmtNum(t.total)} calls)
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Hourly Call Volume Chart */}
      {hasHourlyChart && (
        <div>
          <h2 className="text-xl font-semibold mb-1 text-slate-800">
            Hourly Call Volume
          </h2>
          <p className="text-[11px] text-slate-500 mb-3">
            {hourlyChartMode === "aggregate"
              ? "Calls grouped by hour of day across all dates"
              : "Call volume over time (date & hour)"}
          </p>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartEntries}
                  margin={{ left: 0, right: 10, top: 5, bottom: 0 }}
                >
                  <defs>
                    {hourlyChartData.statuses.map((s, i) => (
                      <linearGradient
                        key={s.key}
                        id={`pdf-grad-${s.key}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor={AREA_COLORS[i % AREA_COLORS.length]}
                          stopOpacity={0.7}
                        />
                        <stop
                          offset="95%"
                          stopColor={AREA_COLORS[i % AREA_COLORS.length]}
                          stopOpacity={0.05}
                        />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e2e8f0"
                  />
                  <XAxis
                    dataKey="time"
                    tick={{ fill: "#64748b", fontSize: 9 }}
                    axisLine={{ stroke: "#e2e8f0" }}
                    tickLine={false}
                    minTickGap={hourlyChartMode === "timeline" ? 60 : 20}
                    tickFormatter={(v: string) => {
                      if (hourlyChartMode === "aggregate") return v;
                      // timeline: "2026-03-04T14:00" → "03/04 14:00"
                      const d = new Date(v);
                      if (isNaN(d.getTime())) return v;
                      return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:00`;
                    }}
                  />
                  <YAxis
                    tick={{ fill: "#64748b", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    width={45}
                  />
                  {hourlyChartData.statuses.map((s, i) => (
                    <Area
                      key={s.key}
                      type="monotone"
                      dataKey={s.key}
                      stackId="1"
                      stroke={AREA_COLORS[i % AREA_COLORS.length]}
                      fill={`url(#pdf-grad-${s.key})`}
                      isAnimationActive={false}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
            {/* Legend */}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 justify-center">
              {hourlyChartData.statuses.map((s, i) => (
                <span
                  key={s.key}
                  className="flex items-center gap-1 text-[10px] text-slate-600"
                >
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-sm"
                    style={{
                      backgroundColor: AREA_COLORS[i % AREA_COLORS.length],
                    }}
                  />
                  {s.label} ({fmtNum(s.total)})
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </PdfSectionWrapper>
  );
}
