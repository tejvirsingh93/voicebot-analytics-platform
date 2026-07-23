import React, { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useDashboard } from "../../context/DashboardContext";
import { MultiSelect } from "../filters/MultiSelect";
import { KpiCard } from "../common/KpiCard";
import { fmtNum, fmtPct, fmtDuration, getColors } from "@/utils/formatters";
import { countBy, sortedEntries, parseDate } from "@/utils/dataProcessing";
import { computeKpis } from "@/utils/computeKpis";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  ComposedChart,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { Table as TableIcon, Activity } from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { ChartErrorBoundary } from "@/components/common/ChartErrorBoundary";

export function StaticSection() {
  const { filteredData, columnMapping } = useDashboard();
  const n = filteredData.length;

  const kpis = useMemo(() => {
    if (n === 0) return [];

    const raw = computeKpis(filteredData, columnMapping);
    const {
      uniqueContacts, connected, connPct, uniqueConnectedContacts,
      uniqueConnPct, avgDur, totalMin, dateRange,
    } = raw;

    const callTypeCol = Object.keys(filteredData[0]).find(
      (c) =>
        c.toLowerCase().includes("call_type") ||
        c.toLowerCase().includes("calltype"),
    );
    let callTypeLabel = "Total Attempts";
    if (callTypeCol) {
      const types = [
        ...new Set(
          filteredData.map((r) => String(r[callTypeCol] || "").toLowerCase()),
        ),
      ];
      if (types.some((t) => t.includes("inbound")))
        callTypeLabel = "Total Inbound Attempts";
      else if (types.some((t) => t.includes("outbound")))
        callTypeLabel = "Total Outbound Attempts";
    }

    return [
      {
        label: callTypeLabel,
        value: fmtNum(n),
        sub: "All rows in filtered dataset",
        tooltipText:
          "Total number of call attempts in the current dataset after filters are applied.",
      },
      {
        label: "Unique Contacts",
        value: fmtNum(uniqueContacts),
        sub: "Distinct phone numbers",
        variant: "accent" as const,
        tooltipText: "Number of distinct phone numbers contacted.",
      },
      {
        label: "Connected Calls",
        value: fmtNum(connected),
        sub: `> 0 sec duration`,
        variant: "success" as const,
        tooltipText:
          "Total number of calls that had a duration greater than 0 seconds.",
      },
      {
        label: "Connectivity %",
        value: connPct + "%",
        sub: `${fmtNum(connected)} of ${fmtNum(n)}`,
        tooltipText: "Percentage of total call attempts that connected.",
      },
      {
        label: "Unique Contact Connectivity %",
        value: uniqueConnPct + "%",
        sub: `${fmtNum(uniqueConnectedContacts)} of ${fmtNum(uniqueContacts)}`,
        tooltipText:
          "Percentage of unique contacts that resulted in a connected call.",
      },
      {
        label: "Avg Handling Time",
        value: fmtDuration(avgDur),
        sub: "Mean connected duration",
        tooltipText: "Average duration of connected calls.",
      },
      ...(totalMin !== null
        ? [
            {
              label: "Total Minutes Deducted",
              value: fmtNum(Math.round(totalMin)),
              sub: "Sum of minutes used",
              tooltipText: "Total billing minutes deducted across all calls.",
            },
          ]
        : []),
      {
        label: "Campaign Date Range",
        value: dateRange.split("→")[0]?.trim() || dateRange,
        sub: dateRange.includes("→")
          ? "→ " + dateRange.split("→")[1]?.trim()
          : "",
        tooltipText: "Date range covered by the current dataset.",
      },
    ];
  }, [filteredData, columnMapping, n]);

  const bestTimes = useMemo(() => {
    const durCol = columnMapping.duration_sec;
    if (!durCol) return null;

    const timeCol =
      columnMapping.call_start_time || columnMapping.creation_date;
    const hourBuckets: Record<number, { total: number; connected: number }> =
      {};

    filteredData.forEach((row) => {
      let dateObj: Date | null = null;
      // Prefer call_start_time for accurate hour extraction
      if (timeCol) {
        const val = row[timeCol];
        if (val) {
          const parsed = new Date(val);
          if (!isNaN(parsed.getTime())) dateObj = parsed;
        }
      }
      if (!dateObj) dateObj = row._date_parsed as Date | null;
      if (!dateObj) return;

      const h = dateObj.getHours();
      if (!hourBuckets[h]) hourBuckets[h] = { total: 0, connected: 0 };
      hourBuckets[h].total++;
      const dur = parseFloat(String(row[durCol]));
      if (!isNaN(dur) && dur > 0) hourBuckets[h].connected++;
    });

    // Require at least 1% of total filtered rows to avoid noisy low-volume hours
    const minCalls = Math.max(10, Math.floor(filteredData.length * 0.01));
    const ranked = Object.entries(hourBuckets)
      .filter(([, b]) => b.total >= minCalls)
      .map(([h, b]) => ({
        hour: parseInt(h),
        total: b.total,
        connected: b.connected,
        rate: (b.connected / b.total) * 100,
      }))
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 3);

    return ranked.length > 0 ? ranked : null;
  }, [filteredData, columnMapping]);

  const botStats = useMemo(() => {
    const botCol = columnMapping.bot_phone;
    if (!botCol) return null;

    const stats: Record<string, { attempts: number; answered: number }> = {};
    const durCol = columnMapping.duration_sec;

    filteredData.forEach((row) => {
      let botNum = String(row[botCol] || "").trim();
      if (!botNum) botNum = "Unknown";

      if (!stats[botNum]) {
        stats[botNum] = { attempts: 0, answered: 0 };
      }

      stats[botNum].attempts += 1;

      if (durCol) {
        const v = parseFloat(String(row[durCol]));
        if (!isNaN(v) && v > 0) {
          stats[botNum].answered += 1;
        }
      }
    });

    return Object.entries(stats)
      .map(([botNum, data]) => ({
        botNum,
        attempts: data.attempts,
        answered: data.answered,
        connectivity:
          data.attempts > 0 ? (data.answered / data.attempts) * 100 : 0,
      }))
      .sort((a, b) => b.attempts - a.attempts);
  }, [filteredData, columnMapping]);

  const renderChartCard = (
    title: string,
    dataKey: string,
    type: "bar" | "doughnut" | "pie" | "line",
    processFn: () => { labels: string[]; values: number[] },
    tooltipText?: string,
  ) => {
    const { labels, values } = processFn();
    if (!labels.length) return null;

    const total = values.reduce((a, b) => a + b, 0);
    const colors = getColors(labels.length);

    const chartData = labels.map((label, idx) => ({
      name: label,
      value: values[idx],
      fill: colors[idx],
    }));

    const chartConfig: ChartConfig = {};
    labels.forEach((l, i) => {
      chartConfig[l] = { label: l, color: colors[i] };
    });

    return (
      <ChartCard
        title={title}
        colName={dataKey}
        labels={labels}
        values={values}
        total={total}
        tooltipText={tooltipText}
      >
        <div className="h-[250px] w-full">
          <ChartContainer config={chartConfig} className="h-[250px] w-full">
            {type === "bar" ? (
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ left: -20, right: 10 }}
              >
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis type="number" hide />
                <YAxis
                  dataKey="name"
                  type="category"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  width={100}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="value" radius={4}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            ) : type === "doughnut" ? (
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="60%"
                  outerRadius="80%"
                  paddingAngle={2}
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
              </PieChart>
            ) : type === "pie" ? (
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  outerRadius="80%"
                  paddingAngle={2}
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
              </PieChart>
            ) : type === "line" ? (
              <LineChart data={chartData} margin={{ left: -20, right: 10 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />
                <YAxis tickLine={false} axisLine={false} fontSize={12} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line
                  type="monotone"
                  dataKey="value"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                  stroke="currentColor"
                />
              </LineChart>
            ) : (
              <></>
            )}
          </ChartContainer>
        </div>
      </ChartCard>
    );
  };

  return (
    <div className="p-6 space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-8 gap-4">
        {kpis.map((k, i) => (
          <KpiCard
            key={i}
            label={k.label}
            value={k.value}
            sub={k.sub}
            variant={k.variant}
            tooltipText={k.tooltipText}
          />
        ))}
      </div>

      {bestTimes && (
        <Card className="bg-card transition-colors">
          <CardContent className="px-5 py-4 flex items-center gap-0">
            <div className="shrink-0 pr-6 border-r border-border">
              <CardTitle className="text-sm font-bold text-foreground flex items-center gap-1">
                Best Time to Call
                <InfoTooltip content="Top 3 hours by connectivity rate. Connectivity = calls with duration > 0s." />
              </CardTitle>
            </div>
            <div className="flex items-center flex-1 min-w-0">
              {bestTimes.map((t, i) => {
                const label = new Date(2000, 0, 1, t.hour).toLocaleTimeString(
                  [],
                  { hour: "numeric", hour12: true },
                );
                const medal =
                  i === 0
                    ? "text-amber-500"
                    : i === 1
                      ? "text-zinc-400"
                      : "text-amber-700";
                return (
                  <div
                    key={t.hour}
                    className="flex-1 flex items-center justify-center gap-2 px-4"
                  >
                    <span className={`text-lg font-bold ${medal}`}>
                      #{i + 1}
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                      {label}
                    </span>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {t.rate.toFixed(1)}% connectivity
                    </span>
                    <span className="text-xs text-muted-foreground/60 whitespace-nowrap">
                      ({fmtNum(t.connected)}/{fmtNum(t.total)})
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <ChartErrorBoundary fallbackMessage="Hourly status chart failed to render.">
        <HourlyStatusChart />
      </ChartErrorBoundary>
      <ChartErrorBoundary fallbackMessage="Time-of-day duration chart failed to render.">
        <TimeOfDayDurationChart />
      </ChartErrorBoundary>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {columnMapping.call_attempts &&
          renderChartCard(
            "Attempts / Redials Distribution",
            columnMapping.call_attempts,
            "bar",
            () => {
              const counts = countBy(filteredData, (r) => {
                const val = String(
                  r[columnMapping.call_attempts!] || "",
                ).trim();
                if (!val || val.toLowerCase() === "unknown") return "Unknown";
                const num = parseInt(val, 10);
                return isNaN(num) ? val : `Attempt ${num}`;
              });
              const entries = Object.entries(counts).sort((a, b) => {
                const numA = parseInt(a[0].replace("Attempt ", ""), 10);
                const numB = parseInt(b[0].replace("Attempt ", ""), 10);
                if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
                if (isNaN(numA) && !isNaN(numB)) return 1;
                if (!isNaN(numA) && isNaN(numB)) return -1;
                return b[1] - a[1];
              });
              return {
                labels: entries.map((e) => e[0]),
                values: entries.map((e) => e[1]),
              };
            },
            "Breakdown of how many attempts were made to reach contacts.",
          )}
        {columnMapping.disposition &&
          renderChartCard(
            "Disposition Breakdown",
            columnMapping.disposition,
            "bar",
            () => {
              const counts = countBy(
                filteredData,
                (r) => r._disposition_normalized || "UNKNOWN",
              );
              const entries = sortedEntries(counts);
              return {
                labels: entries.map((e) => e[0]),
                values: entries.map((e) => e[1]),
              };
            },
            "Volume of calls grouped by their final outcome (disposition).",
          )}
        <ChartErrorBoundary fallbackMessage="Disposition heatmap failed to render.">
          <DispositionHeatmapCard />
        </ChartErrorBoundary>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {botStats && botStats.length > 0 && (
          <Card className="flex flex-col overflow-hidden bg-card transition-colors">
            <CardHeader className="p-4 pb-2 border-b border-border flex flex-row items-center justify-between shrink-0">
              <CardTitle className="text-sm font-bold text-foreground">
                Bot Phone Performance
              </CardTitle>
            </CardHeader>
            <div className="flex-1 overflow-auto min-h-[250px]">
              <Table>
                <TableHeader className="bg-muted/50 sticky top-0 z-10">
                  <TableRow>
                    <TableHead className="text-xs text-muted-foreground whitespace-nowrap">
                      Bot Phone Number
                    </TableHead>
                    <TableHead className="text-xs text-right text-muted-foreground">
                      Attempts
                    </TableHead>
                    <TableHead className="text-xs text-right text-muted-foreground">
                      Answered
                    </TableHead>
                    <TableHead className="text-xs text-right text-muted-foreground whitespace-nowrap">
                      Connectivity %
                      <InfoTooltip content="Percentage of attempts from this bot phone that resulted in a connected call (> 0s)." />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {botStats.map((stat, i) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs font-medium py-2 text-foreground">
                        {stat.botNum}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono py-2 text-foreground">
                        {fmtNum(stat.attempts)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono py-2 text-foreground">
                        {fmtNum(stat.answered)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono py-2 text-foreground">
                        {stat.connectivity.toFixed(1)}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        )}

        {columnMapping.call_status &&
          renderChartCard(
            "Call Status Breakdown",
            columnMapping.call_status,
            "pie",
            () => {
              const counts = countBy(
                filteredData,
                (r) =>
                  String(r[columnMapping.call_status!] || "Unknown").trim() ||
                  "Unknown",
              );
              const entries = sortedEntries(counts);
              return {
                labels: entries.map((e) => e[0]),
                values: entries.map((e) => e[1]),
              };
            },
            "Proportion of calls by their connectivity status.",
          )}
        {columnMapping.call_hangup_by &&
          renderChartCard(
            "Call Hangup By",
            columnMapping.call_hangup_by,
            "doughnut",
            () => {
              const counts = countBy(
                filteredData,
                (r) =>
                  String(
                    r[columnMapping.call_hangup_by!] || "Unknown",
                  ).trim() || "Unknown",
              );
              const entries = sortedEntries(counts);
              return {
                labels: entries.map((e) => e[0]),
                values: entries.map((e) => e[1]),
              };
            },
            "Distribution of who terminated the call (e.g., User vs Bot).",
          )}
      </div>
    </div>
  );
}

interface ChartCardProps {
  title: string;
  colName: string;
  labels: string[];
  values: number[];
  total: number;
  children: ReactNode;
  tooltipText?: string;
}

function ChartCard({
  title,
  colName,
  labels,
  values,
  total,
  children,
  tooltipText,
}: ChartCardProps) {
  const [showData, setShowData] = useState(false);

  return (
    <Card className="flex flex-col overflow-hidden bg-card transition-colors">
      <CardHeader className="p-4 pb-2 border-b border-border flex flex-row items-center justify-between">
        <CardTitle className="text-sm font-bold text-foreground flex items-center gap-1">
          {title}
          {tooltipText && <InfoTooltip content={tooltipText} />}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 flex-1">{children}</CardContent>
      <div className="border-t border-border p-3 flex justify-center bg-muted/5">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowData(!showData)}
          className="h-8 text-xs font-semibold w-full max-w-[200px] gap-2 shadow-sm transition-all hover:shadow hover:bg-secondary/80 text-secondary-foreground"
        >
          {showData ? (
            <>
              <Activity className="h-3.5 w-3.5" />
              Hide Data
            </>
          ) : (
            <>
              <TableIcon className="h-3.5 w-3.5" />
              Show Data
            </>
          )}
        </Button>
      </div>
      {showData && (
        <div className="max-h-[300px] overflow-auto border-t border-border">
          <Table>
            <TableHeader className="bg-muted/50 sticky top-0">
              <TableRow>
                <TableHead className="text-xs text-muted-foreground">
                  {colName}
                </TableHead>
                <TableHead className="text-xs text-right text-muted-foreground">
                  Count
                </TableHead>
                <TableHead className="text-xs text-right text-muted-foreground">
                  %
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {labels.map((l: string, i: number) => (
                <TableRow key={i}>
                  <TableCell className="text-xs font-medium py-2 text-foreground">
                    {l}
                  </TableCell>
                  <TableCell className="text-xs text-right font-mono py-2 text-foreground">
                    {fmtNum(values[i])}
                  </TableCell>
                  <TableCell className="text-xs text-right font-mono py-2 text-foreground">
                    {fmtPct(values[i], total)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

function TimeOfDayDurationChart() {
  const { filteredData, columnMapping } = useDashboard();
  const [showMinMax, setShowMinMax] = useState(true);
  const [viewType, setViewType] = useState<
    | "half-hourly"
    | "hourly"
    | "day-of-week"
    | "timeline-half-hourly"
    | "timeline-hourly"
  >("half-hourly");

  const chartData = useMemo(() => {
    const timeCol =
      columnMapping.call_start_time || columnMapping.creation_date;
    const durCol = columnMapping.duration_sec;

    if (!timeCol && !filteredData.some((r) => r._date_parsed)) return null;
    if (!durCol) return null;

    const buckets: Record<string, number[]> = {};

    filteredData.forEach((row) => {
      let dateObj: Date | null = null;
      if (timeCol) {
        const timeVal = row[timeCol];
        if (timeVal) {
          dateObj = parseDate(timeVal);
        }
      }
      if (!dateObj && row._date_parsed) {
        dateObj = row._date_parsed;
      }

      if (dateObj) {
        const durStr = row[durCol];
        const duration = parseFloat(durStr);
        if (!isNaN(duration) && duration > 0) {
          const hour = dateObj.getHours();
          const min = dateObj.getMinutes();

          let bucketStr = "";
          if (
            viewType === "half-hourly" ||
            viewType === "timeline-half-hourly"
          ) {
            const halfHourBlock = min >= 30 ? "30" : "00";
            bucketStr = `${String(hour).padStart(2, "0")}:${halfHourBlock}`;
          } else if (viewType === "hourly" || viewType === "timeline-hourly") {
            bucketStr = `${String(hour).padStart(2, "0")}:00`;
          } else if (viewType === "day-of-week") {
            const dayOfWeekIndex = dateObj.getDay();
            bucketStr = [
              "Sunday",
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
              "Saturday",
            ][dayOfWeekIndex];
          }

          if (!buckets[bucketStr]) buckets[bucketStr] = [];
          buckets[bucketStr].push(duration);
        }
      }
    });

    const data = Object.keys(buckets)
      .sort((a, b) => {
        if (viewType === "day-of-week") {
          const days = [
            "Sunday",
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
          ];
          return days.indexOf(a) - days.indexOf(b);
        }
        return a.localeCompare(b);
      })
      .map((bucketStr) => {
        const values = buckets[bucketStr].sort((a, b) => a - b);
        const min = values[0];
        const max = values[values.length - 1];
        const sum = values.reduce((a, b) => a + b, 0);
        const avg = sum / values.length;

        const q1 = values[Math.floor(values.length * 0.25)];
        const q3 = values[Math.floor(values.length * 0.75)];
        const median = values[Math.floor(values.length * 0.5)];

        return {
          time: bucketStr,
          minMax: [min, max],
          q1q3: [q1, q3],
          avg: parseFloat(avg.toFixed(1)),
          median: median,
          count: values.length,
          min,
          max,
          q1,
          q3,
        };
      });

    return data;
  }, [filteredData, columnMapping, viewType]);

  if (!chartData || chartData.length === 0) return null;

  return (
    <Card className="pt-0 flex flex-col overflow-hidden bg-card transition-colors">
      <CardHeader className="flex flex-col items-stretch space-y-0 border-b p-0 sm:flex-row">
        <div className="flex flex-1 flex-col justify-center gap-1 px-6 py-5 sm:py-6">
          <CardTitle className="flex items-center gap-1">
            {viewType === "day-of-week"
              ? "Day of Week Duration Distribution"
              : viewType === "half-hourly" ||
                  viewType === "timeline-half-hourly"
                ? "Half-Hourly Duration Distribution"
                : "Hourly Duration Distribution"}
            <InfoTooltip content="Shows how call duration varies throughout the day or week. The box shows the middle 50% of calls, the line shows the average." />
          </CardTitle>
          <CardDescription>
            Candlestick showing Duration spread (min-max & quartiles) by{" "}
            {viewType === "hourly" || viewType === "timeline-hourly"
              ? "Hour"
              : viewType === "half-hourly" ||
                  viewType === "timeline-half-hourly"
                ? "Half-Hour"
                : "Day of Week"}
          </CardDescription>
        </div>
        <div className="flex items-center justify-center p-4 sm:p-6 border-t sm:border-t-0 sm:border-l gap-4 flex-wrap sm:flex-nowrap">
          <div className="flex bg-muted/50 p-1 rounded-lg">
            <Button
              variant={
                viewType === "half-hourly" ||
                viewType === "timeline-half-hourly"
                  ? "default"
                  : "ghost"
              }
              size="sm"
              onClick={() =>
                setViewType(
                  viewType.includes("timeline")
                    ? "timeline-half-hourly"
                    : "half-hourly",
                )
              }
              className="h-8 text-xs font-semibold px-4 rounded-md shadow-none"
            >
              Half-Hourly
            </Button>
            <Button
              variant={
                viewType === "hourly" || viewType === "timeline-hourly"
                  ? "default"
                  : "ghost"
              }
              size="sm"
              onClick={() =>
                setViewType(
                  viewType.includes("timeline") ? "timeline-hourly" : "hourly",
                )
              }
              className="h-8 text-xs font-semibold px-4 rounded-md shadow-none"
            >
              Hourly
            </Button>
            <Button
              variant={viewType === "day-of-week" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewType("day-of-week")}
              className="h-8 text-xs font-semibold px-4 rounded-md shadow-none"
            >
              Day of Week
            </Button>
          </div>
          {(viewType === "half-hourly" ||
            viewType === "hourly" ||
            viewType === "timeline-half-hourly" ||
            viewType === "timeline-hourly") && (
            <div className="flex bg-muted/50 p-1 rounded-lg ml-0 sm:ml-2 mt-2 sm:mt-0">
              <Button
                variant={
                  viewType === "half-hourly" || viewType === "hourly"
                    ? "default"
                    : "ghost"
                }
                size="sm"
                onClick={() => {
                  setViewType(
                    viewType.includes("hourly") && !viewType.includes("half")
                      ? "hourly"
                      : "half-hourly",
                  );
                }}
                className="h-8 text-xs font-semibold px-4 rounded-md shadow-none"
              >
                Aggregate
              </Button>
              <Button
                variant={
                  viewType === "timeline-half-hourly" ||
                  viewType === "timeline-hourly"
                    ? "default"
                    : "ghost"
                }
                size="sm"
                onClick={() => {
                  setViewType(
                    viewType.includes("hourly") && !viewType.includes("half")
                      ? "timeline-hourly"
                      : "timeline-half-hourly",
                  );
                }}
                className="h-8 text-xs font-semibold px-4 rounded-md shadow-none"
              >
                Timeline
              </Button>
            </div>
          )}
          <Button
            variant={showMinMax ? "default" : "outline"}
            size="sm"
            onClick={() => setShowMinMax((v) => !v)}
            className="h-8 text-xs font-semibold px-4 rounded-md shadow-none ml-0 sm:ml-2 mt-2 sm:mt-0"
          >
            Min–Max
          </Button>
        </div>
      </CardHeader>

      <CardContent className="px-2 sm:p-6">
        <ChartContainer
          config={{
            minMax: {
              label: "Min - Max",
              color: "oklch(var(--muted-foreground))",
            },
            q1q3: {
              label: "Q1 - Q3",
              color: "oklch(var(--primary))",
            },
            avg: {
              label: "Average",
              color: "oklch(var(--foreground))",
            },
          }}
          className="aspect-auto h-[350px] w-full mt-4"
        >
          <ComposedChart data={chartData}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />

            <XAxis
              dataKey="time"
              xAxisId="0"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <XAxis dataKey="time" xAxisId="1" hide />

            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              fontSize={12}
              tickFormatter={(v) => `${v}s`}
            />

            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name, item) => {
                    if (name === "minMax" && !showMinMax) return null;
                    let formattedValue = value;
                    if (Array.isArray(value)) {
                      formattedValue = `${value[0]}s - ${value[1]}s`;
                    } else {
                      formattedValue = `${value}s`;
                    }
                    return (
                      <div className="flex w-full items-center gap-2">
                        <div
                          className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-muted-foreground">
                          {name === "minMax"
                            ? "Min - Max"
                            : name === "q1q3"
                              ? "Q1 - Q3"
                              : "Average"}
                        </span>
                        <span className="ml-auto font-mono font-medium tabular-nums text-foreground">
                          {formattedValue}
                        </span>
                      </div>
                    );
                  }}
                />
              }
            />

            {showMinMax && (
              <Bar
                xAxisId="0"
                dataKey="minMax"
                fill="var(--color-minMax)"
                barSize={2}
                radius={2}
              />
            )}
            <Bar
              xAxisId="1"
              dataKey="q1q3"
              fill="var(--color-q1q3)"
              barSize={16}
              radius={4}
            />
            <Line
              xAxisId="0"
              type="monotone"
              dataKey="avg"
              stroke="var(--color-avg)"
              strokeWidth={2}
              dot={{ r: 4, fill: "var(--color-avg)" }}
              activeDot={{ r: 6 }}
            />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

function HourlyStatusChart() {
  const { filteredData, columnMapping, uniqueDispositions } = useDashboard();
  const [viewType, setViewType] = useState<
    | "half-hourly"
    | "hourly"
    | "day-of-week"
    | "timeline-half-hourly"
    | "timeline-hourly"
  >("half-hourly");
  const [overlayDispositions, setOverlayDispositions] = useState<string[]>([]);
  const [hiddenSeries, setHiddenSeries] = useState<Set<string>>(new Set());

  const toggleOverlayDisposition = (disp: string) => {
    setOverlayDispositions((prev) => {
      if (prev.includes(disp)) {
        return prev.filter((d) => d !== disp);
      } else {
        return [...prev, disp];
      }
    });
  };

  const toggleSeries = (key: string) => {
    setHiddenSeries((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const chartData = useMemo(() => {
    const statusCol = columnMapping.call_status || columnMapping.disposition;
    const dispCol = columnMapping.disposition;
    const timeCol =
      columnMapping.call_start_time || columnMapping.creation_date;

    if (!timeCol && !filteredData.some((r) => r._date_parsed)) return null;

    const hourlyData: Record<string, Record<string, string | number>> = {};
    const dayDataDict: Record<string, Record<string, string | number>> = {};
    const statusCounts: Record<string, { label: string; count: number }> = {};

    const overlayTotals: Record<string, number> = {};
    overlayDispositions.forEach((disp) => (overlayTotals[disp] = 0));

    filteredData.forEach((row) => {
      let dateObj: Date | null = null;

      if (timeCol) {
        const timeVal = row[timeCol];
        if (timeVal) {
          dateObj = parseDate(timeVal);
        }
      }

      if (!dateObj && row._date_parsed) {
        dateObj = row._date_parsed;
      }

      if (dateObj) {
        const hour = dateObj.getHours();
        const min = dateObj.getMinutes();
        const halfHourBlock = min >= 30 ? "30" : "00";

        let timeStr = "";
        if (viewType === "hourly") {
          timeStr = `${String(hour).padStart(2, "0")}:00`;
        } else if (viewType === "half-hourly") {
          timeStr = `${String(hour).padStart(2, "0")}:${halfHourBlock}`;
        } else if (viewType === "timeline-hourly") {
          timeStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00`;
        } else {
          timeStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${halfHourBlock}:00`;
        }

        let status = "Unknown";
        if (statusCol) {
          status = String(row[statusCol] || "Unknown").trim() || "Unknown";
        }

        const safeKey = "status_" + status.replace(/[^a-zA-Z0-9]/g, "");

        if (!hourlyData[timeStr]) {
          hourlyData[timeStr] = { time: timeStr };
          overlayDispositions.forEach((disp) => {
            hourlyData[timeStr][`overlay_${disp}`] = 0;
          });
        }

        hourlyData[timeStr][safeKey] =
          Number(hourlyData[timeStr][safeKey] || 0) + 1;

        const dayOfWeekIndex = dateObj.getDay();
        const dayName = [
          "Sunday",
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ][dayOfWeekIndex];
        if (!dayDataDict[dayName]) {
          dayDataDict[dayName] = {
            time: dayName,
            dayIndex: dayOfWeekIndex,
          };
          overlayDispositions.forEach((disp) => {
            dayDataDict[dayName][`overlay_${disp}`] = 0;
          });
        }
        dayDataDict[dayName][safeKey] =
          Number(dayDataDict[dayName][safeKey] || 0) + 1;

        if (!statusCounts[safeKey]) {
          statusCounts[safeKey] = { label: status, count: 0 };
        }
        statusCounts[safeKey].count += 1;

        if (overlayDispositions.length > 0) {
          const dispVal = dispCol
            ? String(row[dispCol] || "").trim()
            : row._disposition_normalized || "";

          overlayDispositions.forEach((disp) => {
            if (dispVal === disp || row._disposition_normalized === disp) {
              if (hourlyData[timeStr][`overlay_${disp}`] === undefined) {
                hourlyData[timeStr][`overlay_${disp}`] = 0;
              }
              if (dayDataDict[dayName][`overlay_${disp}`] === undefined) {
                dayDataDict[dayName][`overlay_${disp}`] = 0;
              }
              hourlyData[timeStr][`overlay_${disp}`] =
                Number(hourlyData[timeStr][`overlay_${disp}`]) + 1;
              dayDataDict[dayName][`overlay_${disp}`] =
                Number(dayDataDict[dayName][`overlay_${disp}`]) + 1;
              overlayTotals[disp] += 1;
            }
          });
        }
      }
    });

    const topStatuses = Object.entries(statusCounts)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 5)
      .map((e) => ({ key: e[0], label: e[1].label, total: e[1].count }));

    if (overlayDispositions.length > 0) {
      overlayDispositions.forEach((disp) => {
        topStatuses.push({
          key: `overlay_${disp}`,
          label: disp,
          total: overlayTotals[disp] || 0,
        });
      });
    }

    const data = Object.values(hourlyData).sort((a, b) =>
      String(a.time).localeCompare(String(b.time)),
    );
    data.forEach((d) => {
      topStatuses.forEach((s) => {
        if (d[s.key] === undefined) d[s.key] = 0;
      });
    });

    const dayDataArray = Object.values(dayDataDict).sort(
      (a, b) => Number(a.dayIndex) - Number(b.dayIndex),
    );
    dayDataArray.forEach((d) => {
      topStatuses.forEach((s) => {
        if (d[s.key] === undefined) d[s.key] = 0;
      });
    });

    return {
      data,
      dayData: dayDataArray,
      statuses: topStatuses,
    };
  }, [filteredData, columnMapping, overlayDispositions, viewType]);

  if (!chartData || chartData.data.length === 0) return null;

  const colors = getColors(chartData.statuses.length);
  const chartConfig: ChartConfig = {};
  chartData.statuses.forEach((statusObj, i) => {
    chartConfig[statusObj.key] = {
      label: statusObj.label,
      color: statusObj.key.startsWith("overlay_")
        ? colors[colors.length - 1 - i]
        : colors[i],
    };
  });

  return (
    <Card className="pt-0 flex flex-col overflow-hidden bg-card transition-colors">
      <CardHeader className="flex flex-col items-stretch space-y-0 border-b p-0 sm:flex-row">
        <div className="flex flex-1 flex-col justify-center gap-1 px-6 py-5 sm:py-6">
          <CardTitle className="flex items-center gap-1">
            {viewType === "half-hourly" || viewType === "timeline-half-hourly"
              ? "Half-Hourly Call Status Trend"
              : viewType === "hourly" || viewType === "timeline-hourly"
                ? "Hourly Call Status Trend"
                : "Day of Week Call Status Trend"}
            <InfoTooltip content="Trend of call volume broken down by top dispositions/statuses over time." />
          </CardTitle>
          <CardDescription>
            Call distribution by status over time
          </CardDescription>
        </div>
        <div className="flex items-center justify-center p-4 sm:p-6 border-t sm:border-t-0 sm:border-l gap-4 flex-wrap sm:flex-nowrap">
          {uniqueDispositions.length > 0 && (
            <div className="flex flex-col gap-1 w-[200px]">
              <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Trend Lines (Disposition)
              </label>
              <MultiSelect
                options={uniqueDispositions}
                selectedValues={overlayDispositions}
                onChange={(vals) => setOverlayDispositions(vals || [])}
                placeholder="Add Trend Line..."
                defaultAllSelected={false}
              />
            </div>
          )}
          <div className="flex bg-muted/50 p-1 rounded-lg">
            <Button
              variant={
                viewType === "half-hourly" ||
                viewType === "timeline-half-hourly"
                  ? "default"
                  : "ghost"
              }
              size="sm"
              onClick={() =>
                setViewType(
                  viewType.includes("timeline")
                    ? "timeline-half-hourly"
                    : "half-hourly",
                )
              }
              className="h-8 text-xs font-semibold px-4 rounded-md shadow-none"
            >
              Half-Hourly
            </Button>
            <Button
              variant={
                viewType === "hourly" || viewType === "timeline-hourly"
                  ? "default"
                  : "ghost"
              }
              size="sm"
              onClick={() =>
                setViewType(
                  viewType.includes("timeline") ? "timeline-hourly" : "hourly",
                )
              }
              className="h-8 text-xs font-semibold px-4 rounded-md shadow-none"
            >
              Hourly
            </Button>
            <Button
              variant={viewType === "day-of-week" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewType("day-of-week")}
              className="h-8 text-xs font-semibold px-4 rounded-md shadow-none"
            >
              Day of Week
            </Button>
          </div>
          {(viewType === "half-hourly" ||
            viewType === "hourly" ||
            viewType === "timeline-half-hourly" ||
            viewType === "timeline-hourly") && (
            <div className="flex bg-muted/50 p-1 rounded-lg ml-0 sm:ml-2 mt-2 sm:mt-0">
              <Button
                variant={
                  viewType === "half-hourly" || viewType === "hourly"
                    ? "default"
                    : "ghost"
                }
                size="sm"
                onClick={() => {
                  setViewType(
                    viewType.includes("hourly") && !viewType.includes("half")
                      ? "hourly"
                      : "half-hourly",
                  );
                }}
                className="h-8 text-xs font-semibold px-4 rounded-md shadow-none"
              >
                Aggregate
              </Button>
              <Button
                variant={
                  viewType === "timeline-half-hourly" ||
                  viewType === "timeline-hourly"
                    ? "default"
                    : "ghost"
                }
                size="sm"
                onClick={() => {
                  setViewType(
                    viewType.includes("hourly") && !viewType.includes("half")
                      ? "timeline-hourly"
                      : "timeline-half-hourly",
                  );
                }}
                className="h-8 text-xs font-semibold px-4 rounded-md shadow-none"
              >
                Timeline
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="px-2 sm:p-6">
        <div className="flex flex-col items-center justify-center mb-8 mt-4 sm:mt-0">
          <p className="text-xs text-muted-foreground mb-3 font-medium">
            Click on any metric below to toggle its visibility on the chart.
            Hover over a trend line to remove it.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {chartData.statuses.map((s) => {
              const isHidden = hiddenSeries.has(s.key);
              const isOverlay = s.key.startsWith("overlay_");
              return (
                <div
                  key={s.key}
                  onClick={() => toggleSeries(s.key)}
                  className={`group relative flex flex-col items-center justify-center px-6 py-4 border rounded-xl min-w-[140px] shadow-sm cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98] ${
                    isHidden
                      ? "bg-muted/5 border-dashed border-border/50 text-muted-foreground hover:bg-muted/10"
                      : `bg-card border-border hover:border-[var(--color-${s.key})] hover:shadow-md ring-1 ring-transparent hover:ring-[var(--color-${s.key})]/20`
                  }`}
                  style={
                    !isHidden && isOverlay
                      ? ({
                          [`--color-${s.key}`]: "oklch(var(--foreground))",
                        } as React.CSSProperties)
                      : undefined
                  }
                >
                  {isOverlay && (
                    <button
                      className="absolute -top-2 -right-2 bg-destructive/90 text-destructive-foreground hover:bg-destructive shadow-sm rounded-full w-5 h-5 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleOverlayDisposition(s.label);
                        if (!isHidden) toggleSeries(s.key);
                      }}
                      title="Remove Trend Line"
                    >
                      <span className="sr-only">Remove</span>
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M18 6 6 18" />
                        <path d="m6 6 12 12" />
                      </svg>
                    </button>
                  )}
                  <div className="flex items-center gap-2 mb-2">
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{
                        backgroundColor: isHidden
                          ? "currentColor"
                          : isOverlay
                            ? `var(--color-${s.key})`
                            : `var(--color-${s.key})`,
                      }}
                    />
                    <span
                      className="text-[11px] uppercase font-bold text-muted-foreground tracking-wider max-w-[100px] truncate"
                      title={s.label}
                    >
                      {s.label}
                    </span>
                  </div>
                  <span
                    className="text-3xl font-black relative"
                    style={{
                      color: isHidden
                        ? "currentColor"
                        : isOverlay
                          ? `var(--color-${s.key})`
                          : `var(--color-${s.key})`,
                    }}
                  >
                    {fmtNum(s.total)}
                  </span>
                  {isHidden && (
                    <div className="absolute inset-0 pointer-events-none rounded-xl overflow-hidden opacity-20">
                      <svg width="100%" height="100%">
                        <pattern
                          id={`diagonal-${s.key}`}
                          patternUnits="userSpaceOnUse"
                          width="12"
                          height="12"
                          patternTransform="rotate(45)"
                        >
                          <line
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="12"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                        </pattern>
                        <rect
                          width="100%"
                          height="100%"
                          fill={`url(#diagonal-${s.key})`}
                        />
                      </svg>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-[350px] w-full"
        >
          {viewType === "half-hourly" ||
          viewType === "hourly" ||
          viewType === "timeline-half-hourly" ||
          viewType === "timeline-hourly" ? (
            <ComposedChart data={chartData.data}>
              <defs>
                {chartData.statuses.map((statusObj) => (
                  <linearGradient
                    key={statusObj.key}
                    id={`fill-${statusObj.key}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor={`var(--color-${statusObj.key})`}
                      stopOpacity={0.8}
                    />
                    <stop
                      offset="95%"
                      stopColor={`var(--color-${statusObj.key})`}
                      stopOpacity={0.1}
                    />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="time"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={32}
                tickFormatter={(value) => {
                  if (viewType === "half-hourly" || viewType === "hourly")
                    return value;
                  const d = new Date(value);
                  const hrs = String(d.getHours()).padStart(2, "0");
                  const mins = String(d.getMinutes()).padStart(2, "0");
                  return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")} ${hrs}:${mins}`;
                }}
              />
              <YAxis
                yAxisId="left"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={12}
              />
              {overlayDispositions.length > 0 && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  fontSize={12}
                  tickFormatter={(value) => `${value}`}
                />
              )}
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    labelFormatter={(value) => {
                      if (viewType === "half-hourly" || viewType === "hourly")
                        return value;
                      const d = new Date(value);
                      const hrs = String(d.getHours()).padStart(2, "0");
                      const mins = String(d.getMinutes()).padStart(2, "0");
                      return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")} ${hrs}:${mins}`;
                    }}
                    indicator="dot"
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              {chartData.statuses.map(
                (statusObj) =>
                  !statusObj.key.startsWith("overlay_") &&
                  !hiddenSeries.has(statusObj.key) && (
                    <Area
                      yAxisId="left"
                      key={statusObj.key}
                      dataKey={statusObj.key}
                      type="natural"
                      fill={`url(#fill-${statusObj.key})`}
                      stroke={`var(--color-${statusObj.key})`}
                    />
                  ),
              )}
              {chartData.statuses
                .filter((s) => s.key.startsWith("overlay_"))
                .map(
                  (statusObj) =>
                    !hiddenSeries.has(statusObj.key) && (
                      <Line
                        key={statusObj.key}
                        yAxisId="right"
                        dataKey={statusObj.key}
                        type="monotone"
                        stroke={`var(--color-${statusObj.key})`}
                        strokeWidth={3}
                        dot={{ r: 2, fill: `var(--color-${statusObj.key})` }}
                        activeDot={{ r: 4 }}
                      />
                    ),
                )}
            </ComposedChart>
          ) : (
            <ComposedChart data={chartData.dayData}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="time"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tickFormatter={(value) => value.slice(0, 3)}
              />
              <YAxis
                yAxisId="left"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={12}
              />
              {overlayDispositions.length > 0 && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  fontSize={12}
                  tickFormatter={(value) => `${value}`}
                />
              )}
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent indicator="dot" />}
              />
              <ChartLegend content={<ChartLegendContent />} />
              {chartData.statuses.map(
                (statusObj) =>
                  !statusObj.key.startsWith("overlay_") &&
                  !hiddenSeries.has(statusObj.key) && (
                    <Bar
                      yAxisId="left"
                      key={statusObj.key}
                      dataKey={statusObj.key}
                      fill={`var(--color-${statusObj.key})`}
                      radius={[4, 4, 0, 0]}
                    />
                  ),
              )}
              {chartData.statuses
                .filter((s) => s.key.startsWith("overlay_"))
                .map(
                  (statusObj) =>
                    !hiddenSeries.has(statusObj.key) && (
                      <Line
                        key={statusObj.key}
                        yAxisId="right"
                        dataKey={statusObj.key}
                        type="monotone"
                        stroke={`var(--color-${statusObj.key})`}
                        strokeWidth={3}
                        dot={{ r: 2, fill: `var(--color-${statusObj.key})` }}
                        activeDot={{ r: 4 }}
                      />
                    ),
                )}
            </ComposedChart>
          )}
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
function DispositionHeatmapCard() {
  const { filteredData, columnMapping, uniqueDispositions } = useDashboard();
  const [selectedDispositions, setSelectedDispositions] = useState<string[]>(
    [],
  );

  const heatmapBuckets = useMemo(() => {
    let maxDuration = 0;
    const durCol = columnMapping.duration_sec;
    if (durCol) {
      filteredData.forEach((row) => {
        const disp = row._disposition_normalized || "UNKNOWN";
        if (selectedDispositions.includes(disp)) {
          const v = parseFloat(String(row[durCol]));
          if (!isNaN(v) && v > maxDuration) {
            maxDuration = v;
          }
        }
      });
    }

    const bucketSize = 15;
    const maxBuckets = 20; // Up to 300s
    const buckets: string[] = [];

    // Always show at least up to 60s (4 buckets of 15s)
    const neededBuckets = Math.max(4, Math.ceil(maxDuration / bucketSize));
    const numBuckets = Math.min(neededBuckets, maxBuckets);

    for (let i = 0; i < numBuckets; i++) {
      const start = i * bucketSize + (i === 0 ? 0 : 1);
      const end = (i + 1) * bucketSize;
      buckets.push(`${start}-${end}s`);
    }

    buckets.push(`>${numBuckets * bucketSize}s`);

    return buckets;
  }, [filteredData, columnMapping, selectedDispositions]);

  const getBucket = (sec: number, buckets: string[]) => {
    if (sec <= 0) return buckets[0];

    const bucketSize = 15;
    const bucketIndex = Math.floor((sec - 0.001) / bucketSize);

    if (bucketIndex < buckets.length) {
      const start = bucketIndex * bucketSize + (bucketIndex === 0 ? 0 : 1);
      const end = (bucketIndex + 1) * bucketSize;
      const label = `${start}-${end}s`;
      if (buckets.includes(label)) {
        return label;
      }
    }

    return buckets[buckets.length - 1]; // return the last 'catch-all' bucket
  };

  const heatmapData = useMemo(() => {
    const data: Record<string, Record<string, number>> = {};
    selectedDispositions.forEach((disp) => {
      data[disp] = {};
      heatmapBuckets.forEach((b) => (data[disp][b] = 0));
    });

    if (selectedDispositions.length === 0) return { data, max: 0 };

    const durCol = columnMapping.duration_sec;
    let max = 0;

    if (durCol) {
      filteredData.forEach((row) => {
        const disp = row._disposition_normalized || "UNKNOWN";
        if (selectedDispositions.includes(disp)) {
          const v = parseFloat(String(row[durCol]));
          if (!isNaN(v)) {
            const b = getBucket(v, heatmapBuckets);
            data[disp][b]++;
            if (data[disp][b] > max) max = data[disp][b];
          }
        }
      });
    }

    return { data, max };
  }, [filteredData, columnMapping, selectedDispositions, heatmapBuckets]);

  return (
    <Card className="flex flex-col overflow-hidden bg-card transition-colors lg:col-span-1">
      <CardHeader className="p-4 pb-2 border-b border-border flex flex-col xl:flex-row items-start xl:items-center justify-between gap-3 shrink-0">
        <div>
          <CardTitle className="text-sm font-bold text-foreground flex items-center gap-1">
            Success Heatmap
            <InfoTooltip content="Distribution of call durations grouped by successful dispositions." />
          </CardTitle>
          <CardDescription className="text-xs">
            Dispositions vs Call Duration
          </CardDescription>
        </div>
        <div className="w-full xl:w-auto xl:max-w-[200px]">
          <MultiSelect
            options={uniqueDispositions}
            selectedValues={selectedDispositions}
            onChange={(vals) => setSelectedDispositions(vals || [])}
            placeholder="Select dispositions..."
            defaultAllSelected={false}
          />
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-1 flex flex-col min-h-[250px] overflow-hidden">
        {selectedDispositions.length === 0 ? (
          <div className="flex-1 flex items-center justify-center border-2 border-dashed border-border rounded-xl p-6 text-center text-muted-foreground bg-muted/5 text-sm h-full min-h-[200px]">
            Select one or more successful dispositions to view the heatmap.
          </div>
        ) : (
          <div className="w-full flex-1 overflow-auto custom-scrollbar">
            <div className="min-w-max pb-2">
              <div
                className="grid gap-1 items-stretch"
                style={{
                  gridTemplateColumns: `auto repeat(${heatmapBuckets.length}, minmax(40px, 1fr))`,
                }}
              >
                {/* Header row */}
                <div className="text-[10px] font-semibold text-muted-foreground p-2 flex items-end justify-end border-b border-border uppercase tracking-wider">
                  Duration →
                </div>
                {heatmapBuckets.map((b) => (
                  <div
                    key={b}
                    className="text-[10px] font-semibold text-muted-foreground p-2 text-center whitespace-nowrap border-b border-border flex items-end justify-center tracking-wider"
                  >
                    {b}
                  </div>
                ))}

                {/* Data rows */}
                {selectedDispositions.map((disp) => (
                  <React.Fragment key={disp}>
                    <div
                      className="text-[11px] font-bold text-foreground p-2 flex items-center justify-end text-right truncate max-w-[150px] border-r border-border pr-3"
                      title={disp}
                    >
                      {disp}
                    </div>
                    {heatmapBuckets.map((b) => {
                      const count = heatmapData.data[disp][b];
                      const intensity =
                        heatmapData.max > 0 ? count / heatmapData.max : 0;

                      let bg = "transparent";
                      let color = "var(--muted-foreground)";

                      if (count > 0) {
                        bg = `oklch(var(--primary) / ${Math.max(0.15, intensity * 0.9)})`;
                        color =
                          intensity > 0.4
                            ? "var(--primary-foreground)"
                            : "var(--foreground)";
                      }

                      return (
                        <div
                          key={`${disp}-${b}`}
                          className="flex items-center justify-center rounded-md text-xs font-semibold transition-colors m-0.5"
                          style={{
                            backgroundColor: bg,
                            color:
                              count > 0
                                ? intensity > 0.4
                                  ? "#fff"
                                  : "inherit"
                                : color,
                            minHeight: "36px",
                          }}
                          title={`${disp} / ${b}: ${count}`}
                        >
                          {count > 0 ? count : "-"}
                        </div>
                      );
                    })}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
