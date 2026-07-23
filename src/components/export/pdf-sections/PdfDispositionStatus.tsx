import { PdfSectionWrapper } from "./PdfSectionWrapper";
import type { PdfChartEntry } from "@/hooks/usePdfReportData";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
} from "recharts";

const COLORS = [
  "#3b82f6", // blue-500
  "#8b5cf6", // violet-500
  "#ec4899", // pink-500
  "#10b981", // emerald-500
  "#f59e0b", // amber-500
  "#06b6d4", // cyan-500
  "#f43f5e", // rose-500
  "#84cc16", // lime-500
  "#a855f7", // purple-500
  "#14b8a6", // teal-500
];

interface PdfDispositionStatusProps {
  dispositionData: PdfChartEntry[];
  callStatusData: PdfChartEntry[];
  hangupByData: PdfChartEntry[];
  pageNumber: number;
  totalPages: number;
}

export function PdfDispositionStatus({
  dispositionData,
  callStatusData,
  hangupByData,
  pageNumber,
  totalPages,
}: PdfDispositionStatusProps) {
  const hasDonutData = callStatusData.length > 0 || hangupByData.length > 0;

  return (
    <PdfSectionWrapper pageNumber={pageNumber} totalPages={totalPages}>
      <h2 className="text-xl font-semibold mb-5 text-slate-800">
        Disposition & Status Analysis
      </h2>

      {/* Disposition Breakdown */}
      <div className="mb-6">
        <h3 className="text-sm font-bold text-slate-700 mb-3">
          Disposition Breakdown
        </h3>
        {dispositionData.length > 0 ? (
          <div
            className="rounded-lg bg-slate-50 border border-slate-200 p-4"
            style={{
              height: Math.max(200, Math.min(dispositionData.length * 28 + 40, 400)),
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dispositionData}
                layout="vertical"
                margin={{ left: 0, right: 10, top: 0, bottom: 0 }}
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
                  width={160}
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={{ stroke: "#e2e8f0" }}
                />
                <Bar
                  dataKey="value"
                  radius={[0, 4, 4, 0]}
                  isAnimationActive={false}
                >
                  {dispositionData.map((_entry, index) => (
                    <Cell
                      key={`disp-${index}`}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-slate-500 text-sm">(no data)</p>
        )}
        {dispositionData.length > 0 && (
          <DataTable data={dispositionData} className="mt-3" />
        )}
      </div>

      {/* Donut Charts Row */}
      {hasDonutData && (
        <div
          className={`grid gap-6 ${callStatusData.length > 0 && hangupByData.length > 0 ? "grid-cols-2" : "grid-cols-1"}`}
        >
          {callStatusData.length > 0 && (
            <DonutSection
              title="Call Status"
              data={callStatusData}
            />
          )}
          {hangupByData.length > 0 && (
            <DonutSection
              title="Call Hangup By"
              data={hangupByData}
            />
          )}
        </div>
      )}
    </PdfSectionWrapper>
  );
}

function DonutSection({
  title,
  data,
}: {
  title: string;
  data: PdfChartEntry[];
}) {
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div>
      <h3 className="text-sm font-bold text-slate-700 mb-3">{title}</h3>
      <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
        <div className="h-[180px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius="55%"
                outerRadius="80%"
                paddingAngle={2}
                isAnimationActive={false}
              >
                {data.map((_entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={COLORS[index % COLORS.length]}
                  />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        {/* Legend */}
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 justify-center">
          {data.map((d, i) => (
            <span key={i} className="flex items-center gap-1 text-[10px] text-slate-600">
              <span
                className="inline-block w-2 h-2 rounded-full"
                style={{ backgroundColor: COLORS[i % COLORS.length] }}
              />
              {d.name} ({total > 0 ? ((d.value / total) * 100).toFixed(1) : 0}%)
            </span>
          ))}
        </div>
      </div>
      <DataTable data={data} className="mt-3" />
    </div>
  );
}

function DataTable({
  data,
  className = "",
}: {
  data: PdfChartEntry[];
  className?: string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <table
      className={`w-full text-[10px] text-left border-collapse ${className}`}
    >
      <thead>
        <tr className="border-b border-slate-300">
          <th className="py-1 pr-2 font-semibold text-slate-600">Name</th>
          <th className="py-1 px-2 font-semibold text-slate-600 text-right">
            Count
          </th>
          <th className="py-1 pl-2 font-semibold text-slate-600 text-right">
            %
          </th>
        </tr>
      </thead>
      <tbody>
        {data.map((d, i) => (
          <tr
            key={i}
            className={i % 2 === 0 ? "bg-slate-50" : "bg-white"}
          >
            <td className="py-0.5 pr-2 text-slate-700 flex items-center gap-1">
              <span
                className="inline-block w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: COLORS[i % COLORS.length] }}
              />
              {d.name}
            </td>
            <td className="py-0.5 px-2 text-slate-700 text-right tabular-nums">
              {d.value.toLocaleString()}
            </td>
            <td className="py-0.5 pl-2 text-slate-500 text-right tabular-nums">
              {total > 0 ? ((d.value / total) * 100).toFixed(1) : "0.0"}%
            </td>
          </tr>
        ))}
        <tr className="border-t border-slate-300 font-semibold">
          <td className="py-1 pr-2 text-slate-800">Total</td>
          <td className="py-1 px-2 text-slate-800 text-right tabular-nums">
            {total.toLocaleString()}
          </td>
          <td className="py-1 pl-2 text-slate-600 text-right">100%</td>
        </tr>
      </tbody>
    </table>
  );
}
