import { useMemo } from "react";
import { useDashboard } from "@/context/DashboardContext";
import { countBy, sortedEntries, parseDate } from "@/utils/dataProcessing";
import { computeKpis } from "@/utils/computeKpis";
import { fmtNum, fmtDuration } from "@/utils/formatters";
import type { DataRow, DynamicChartConfig } from "@/types";

export interface PdfKpi {
  label: string;
  value: string;
  sub: string;
}

export interface PdfBestTime {
  hour: number;
  label: string;
  total: number;
  connected: number;
  rate: number;
}

export interface PdfBotStat {
  botNum: string;
  attempts: number;
  answered: number;
  connectivity: number;
}

export interface PdfFunnelStage {
  label: string;
  count: number;
  stage: number;
}

export interface PdfChartEntry {
  name: string;
  value: number;
}

export interface PdfHourlyEntry {
  time: string;
  total: number;
  [key: string]: string | number; // dynamic status keys
}

export interface PdfHourlyChartData {
  aggregate: PdfHourlyEntry[];
  timeline: PdfHourlyEntry[];
  statuses: { key: string; label: string; total: number }[];
}

export interface PdfDynamicChart {
  title: string;
  column: string;
  metric: string;
  entries: PdfChartEntry[];
}

export interface SectionAvailability {
  coverKpis: boolean;
  dispositionStatus: boolean;
  funnel: boolean;
  additionalInsights: boolean;
}

export interface PdfReportData {
  kpis: PdfKpi[];
  bestTimes: PdfBestTime[] | null;
  botStats: PdfBotStat[] | null;
  dispositionData: PdfChartEntry[];
  callStatusData: PdfChartEntry[];
  hangupByData: PdfChartEntry[];
  hourlyChartData: PdfHourlyChartData;
  funnelStages: PdfFunnelStage[];
  attemptsData: PdfChartEntry[];
  activeFiltersSummary: string[];
  dynamicChartData: PdfDynamicChart[];
  sectionAvailability: SectionAvailability;
}

export function usePdfReportData(): PdfReportData {
  const { filteredData, columnMapping, filters, funnelConfig, dynamicCharts } =
    useDashboard();

  const n = filteredData.length;

  const kpis = useMemo((): PdfKpi[] => {
    if (n === 0) return [];

    const raw = computeKpis(filteredData, columnMapping);
    const {
      uniqueContacts, connected, connPct, uniqueConnectedContacts,
      uniqueConnPct, avgDur, totalMin, dateRange,
    } = raw;

    return [
      { label: "Total Attempts", value: fmtNum(n), sub: "All filtered rows" },
      {
        label: "Unique Contacts",
        value: fmtNum(uniqueContacts),
        sub: "Distinct phone numbers",
      },
      {
        label: "Connected Calls",
        value: fmtNum(connected),
        sub: `Duration > 0s`,
      },
      {
        label: "Connectivity %",
        value: connPct + "%",
        sub: `${fmtNum(connected)} of ${fmtNum(n)}`,
      },
      {
        label: "Unique Contact Connectivity %",
        value: uniqueConnPct + "%",
        sub: `${fmtNum(uniqueConnectedContacts)} of ${fmtNum(uniqueContacts)}`,
      },
      {
        label: "Avg Handling Time",
        value: fmtDuration(avgDur),
        sub: "Mean connected duration",
      },
      ...(totalMin !== null
        ? [
            {
              label: "Total Minutes Deducted",
              value: fmtNum(Math.round(totalMin)),
              sub: "Sum of minutes used",
            },
          ]
        : []),
      {
        label: "Campaign Date Range",
        value: dateRange,
        sub: "",
      },
    ];
  }, [filteredData, columnMapping, n]);

  const bestTimes = useMemo((): PdfBestTime[] | null => {
    const durCol = columnMapping.duration_sec;
    if (!durCol) return null;

    const timeCol =
      columnMapping.call_start_time || columnMapping.creation_date;
    const hourBuckets: Record<number, { total: number; connected: number }> =
      {};

    filteredData.forEach((row) => {
      let dateObj: Date | null = null;
      if (timeCol) {
        const val = row[timeCol];
        if (val) {
          dateObj = parseDate(val);
        }
      }
      if (!dateObj) dateObj = row._date_parsed as Date | null;
      if (!dateObj) return;

      const h = dateObj.getHours();
      if (!hourBuckets[h]) hourBuckets[h] = { total: 0, connected: 0 };
      hourBuckets[h].total++;
      const dur = parseFloat(row[durCol]);
      if (!isNaN(dur) && dur > 0) hourBuckets[h].connected++;
    });

    const minCalls = Math.max(10, Math.floor(filteredData.length * 0.01));
    const ranked = Object.entries(hourBuckets)
      .filter(([, b]) => b.total >= minCalls)
      .map(([h, b]) => ({
        hour: parseInt(h),
        label: new Date(2000, 0, 1, parseInt(h)).toLocaleTimeString([], {
          hour: "numeric",
          hour12: true,
        }),
        total: b.total,
        connected: b.connected,
        rate: (b.connected / b.total) * 100,
      }))
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 3);

    return ranked.length > 0 ? ranked : null;
  }, [filteredData, columnMapping]);

  const botStats = useMemo((): PdfBotStat[] | null => {
    const botCol = columnMapping.bot_phone;
    if (!botCol) return null;

    const stats: Record<string, { attempts: number; answered: number }> = {};
    const durCol = columnMapping.duration_sec;

    filteredData.forEach((row) => {
      let botNum = String(row[botCol] || "").trim();
      if (!botNum) botNum = "Unknown";
      if (!stats[botNum]) stats[botNum] = { attempts: 0, answered: 0 };
      stats[botNum].attempts += 1;
      if (durCol) {
        const v = parseFloat(row[durCol]);
        if (!isNaN(v) && v > 0) stats[botNum].answered += 1;
      }
    });

    const result = Object.entries(stats)
      .map(([botNum, data]) => ({
        botNum,
        attempts: data.attempts,
        answered: data.answered,
        connectivity:
          data.attempts > 0 ? (data.answered / data.attempts) * 100 : 0,
      }))
      .sort((a, b) => b.attempts - a.attempts);

    return result.length > 0 ? result : null;
  }, [filteredData, columnMapping]);

  const dispositionData = useMemo((): PdfChartEntry[] => {
    if (n === 0) return [];
    const dispCol = columnMapping.disposition;
    const counts = countBy(filteredData, (r) =>
      dispCol
        ? String(r[dispCol] || "Unknown").trim()
        : r._disposition_normalized || "Unknown",
    );
    return sortedEntries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredData, columnMapping, n]);

  const callStatusData = useMemo((): PdfChartEntry[] => {
    const statusCol = columnMapping.call_status;
    if (!statusCol || n === 0) return [];
    const counts = countBy(
      filteredData,
      (r) => String(r[statusCol] || "Unknown").trim() || "Unknown",
    );
    return sortedEntries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredData, columnMapping, n]);

  const hangupByData = useMemo((): PdfChartEntry[] => {
    const hangupCol = columnMapping.call_hangup_by;
    if (!hangupCol || n === 0) return [];
    const counts = countBy(
      filteredData,
      (r) => String(r[hangupCol] || "Unknown").trim() || "Unknown",
    );
    return sortedEntries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredData, columnMapping, n]);

  const hourlyChartData = useMemo((): PdfHourlyChartData => {
    if (n === 0) return { aggregate: [], timeline: [], statuses: [] };

    const statusCol = columnMapping.call_status || columnMapping.disposition;
    const timeCol =
      columnMapping.call_start_time || columnMapping.creation_date;

    const aggBuckets: Record<string, Record<string, number>> = {};
    const tlBuckets: Record<string, Record<string, number>> = {};
    const statusCounts: Record<string, number> = {};

    filteredData.forEach((row) => {
      let dateObj: Date | null = null;
      if (timeCol) {
        const val = row[timeCol];
        if (val) {
          dateObj = parseDate(val);
        }
      }
      if (!dateObj) dateObj = row._date_parsed ?? null;
      if (!dateObj) return;

      const hour = dateObj.getHours();
      const aggKey = `${String(hour).padStart(2, "0")}:00`;
      const tlKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00`;

      let status = "Unknown";
      if (statusCol) {
        status = String(row[statusCol] || "Unknown").trim() || "Unknown";
      }
      const safeKey = "s_" + status.replace(/[^a-zA-Z0-9]/g, "");

      // Aggregate
      if (!aggBuckets[aggKey]) aggBuckets[aggKey] = {};
      aggBuckets[aggKey][safeKey] = (aggBuckets[aggKey][safeKey] || 0) + 1;

      // Timeline
      if (!tlBuckets[tlKey]) tlBuckets[tlKey] = {};
      tlBuckets[tlKey][safeKey] = (tlBuckets[tlKey][safeKey] || 0) + 1;

      statusCounts[safeKey] = (statusCounts[safeKey] || 0) + 1;
    });

    const topStatuses = Object.entries(statusCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([key, count]) => ({
        key,
        label: key.replace(/^s_/, "").replace(/([a-z])([A-Z])/g, "$1 $2"),
        total: count,
      }));

    // Recover original label from the data
    if (statusCol) {
      const labelMap: Record<string, string> = {};
      filteredData.forEach((row) => {
        const status = String(row[statusCol] || "Unknown").trim() || "Unknown";
        const safeKey = "s_" + status.replace(/[^a-zA-Z0-9]/g, "");
        if (!labelMap[safeKey]) labelMap[safeKey] = status;
      });
      topStatuses.forEach((s) => {
        if (labelMap[s.key]) s.label = labelMap[s.key];
      });
    }

    const buildEntries = (
      buckets: Record<string, Record<string, number>>,
    ): PdfHourlyEntry[] => {
      return Object.entries(buckets)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([time, counts]) => {
          // Total includes ALL statuses, not just the top 5 displayed
          const total = Object.values(counts).reduce((s, v) => s + v, 0);
          const entry: PdfHourlyEntry = { time, total };
          topStatuses.forEach((s) => {
            entry[s.key] = counts[s.key] || 0;
          });
          return entry;
        });
    };

    return {
      aggregate: buildEntries(aggBuckets),
      timeline: buildEntries(tlBuckets),
      statuses: topStatuses,
    };
  }, [filteredData, columnMapping, n]);

  const funnelStages = useMemo((): PdfFunnelStage[] => {
    if (n === 0) return [];
    const durCol = columnMapping.duration_sec;
    const fc = funnelConfig;

    let baseData: DataRow[] = filteredData;
    if (fc.viewMode === "unique" && columnMapping.phone_number) {
      const seen = new Set();
      baseData = filteredData.filter((r) => {
        const p = r[columnMapping.phone_number!];
        if (seen.has(p)) return false;
        seen.add(p);
        return true;
      });
    }

    const stages: PdfFunnelStage[] = [];
    let currentStageIndex = 1;
    const s1Count = baseData.length;
    stages.push({
      label: "Total Contacts",
      count: s1Count,
      stage: currentStageIndex++,
    });

    const s2Count = durCol
      ? baseData.filter((r) => {
          const v = parseFloat(r[durCol]);
          return !isNaN(v) && v > 0;
        }).length
      : s1Count;
    stages.push({
      label: "Connected (Answered)",
      count: s2Count,
      stage: currentStageIndex++,
    });

    let lastData = durCol
      ? baseData.filter((r) => {
          const v = parseFloat(r[durCol]);
          return !isNaN(v) && v > 0;
        })
      : baseData;

    if (fc.stage3 !== null) {
      lastData = durCol
        ? baseData.filter((r) => {
            const v = parseFloat(r[durCol]);
            return !isNaN(v) && v >= fc.stage3!;
          })
        : lastData;
      stages.push({
        label: `Engaged (> ${fc.stage3}s)`,
        count: lastData.length,
        stage: currentStageIndex++,
      });
    }

    if (fc.stage4 !== null) {
      lastData = durCol
        ? baseData.filter((r) => {
            const v = parseFloat(r[durCol]);
            return !isNaN(v) && v >= fc.stage4!;
          })
        : lastData;
      stages.push({
        label: `Conversation (> ${fc.stage4}s)`,
        count: lastData.length,
        stage: currentStageIndex++,
      });
    }

    let currentCustomData = lastData;
    if (fc.customStages && fc.customStages.length > 0) {
      fc.customStages.forEach((stage) => {
        currentCustomData = currentCustomData.filter((row) => {
          const rowVal = row[stage.column];
          if (rowVal === undefined || rowVal === null) return false;
          const rowStr = String(rowVal).toLowerCase();
          const valStr = stage.value.toLowerCase();
          switch (stage.operator) {
            case "equals":
              return rowStr === valStr;
            case "not_equals":
              return rowStr !== valStr;
            case "contains":
              return rowStr.includes(valStr);
            case "greater_than": {
              const rn = parseFloat(String(rowVal));
              const vn = parseFloat(stage.value);
              return !isNaN(rn) && !isNaN(vn) && rn > vn;
            }
            case "less_than": {
              const rn = parseFloat(String(rowVal));
              const vn = parseFloat(stage.value);
              return !isNaN(rn) && !isNaN(vn) && rn < vn;
            }
            default:
              return true;
          }
        });
        stages.push({
          label: stage.name,
          count: currentCustomData.length,
          stage: currentStageIndex++,
        });
      });
    }

    const expConv = fc.expConvDispositions;
    const s7Count =
      expConv.length > 0
        ? currentCustomData.filter((r) =>
            expConv.includes(r._disposition_normalized || ""),
          ).length
        : 0;
    if (s7Count > 0)
      stages.push({
        label: "Expected Conversion",
        count: s7Count,
        stage: currentStageIndex++,
      });

    const s8Count = fc.actualConv;
    if (s8Count != null)
      stages.push({
        label: "Actual Conversion",
        count: s8Count,
        stage: currentStageIndex++,
      });

    return stages;
  }, [filteredData, columnMapping, funnelConfig, n]);

  const attemptsData = useMemo((): PdfChartEntry[] => {
    const attemptsCol = columnMapping.call_attempts;
    if (!attemptsCol || n === 0) return [];
    const counts = countBy(filteredData, (r) => {
      const val = String(r[attemptsCol] || "").trim();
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
    return entries.map(([name, value]) => ({ name, value }));
  }, [filteredData, columnMapping, n]);

  const activeFiltersSummary = useMemo((): string[] => {
    const pills: string[] = [];
    if (filters.datePreset === "7") pills.push("Last 7 days");
    else if (filters.datePreset === "30") pills.push("Last 30 days");
    else if (filters.datePreset === "custom") {
      if (filters.dateFrom) pills.push(`From: ${filters.dateFrom}`);
      if (filters.dateTo) pills.push(`To: ${filters.dateTo}`);
    }
    if (filters.dispositions && filters.dispositions.length > 0)
      pills.push(`Dispositions: ${filters.dispositions.length} selected`);
    if (filters.callStatuses && filters.callStatuses.length > 0)
      pills.push(`Statuses: ${filters.callStatuses.length} selected`);
    if (filters.agents && filters.agents.length > 0)
      pills.push(`Agents: ${filters.agents.length} selected`);
    if (filters.durationMin > 0)
      pills.push(`Min duration: ${filters.durationMin}s`);
    if (filters.hangupBy && filters.hangupBy.length > 0)
      pills.push(`Hangup by: ${filters.hangupBy.length} selected`);
    if (filters.botPhones && filters.botPhones.length > 0)
      pills.push(`Bot phones: ${filters.botPhones.length} selected`);
    if (filters.callAttempts && filters.callAttempts.length > 0)
      pills.push(`Attempts: ${filters.callAttempts.length} selected`);
    if (filters.phoneNumber) pills.push(`Phone: ${filters.phoneNumber}`);
    return pills;
  }, [filters]);

  const dynamicChartData = useMemo((): PdfDynamicChart[] => {
    return dynamicCharts.slice(0, 4).map((config: DynamicChartConfig) => {
      const colData = filteredData
        .map((r) => r[config.column])
        .filter((v) => v !== "" && v != null && v !== undefined);
      const counts = countBy(
        colData,
        (v) => String(v).toUpperCase().trim() || "UNKNOWN",
      );
      const entries = sortedEntries(counts);
      const total = entries.reduce((s, e) => s + e[1], 0);
      const chartEntries: PdfChartEntry[] = entries.map(([name, count]) => ({
        name,
        value:
          config.metric === "PERCENTAGE"
            ? parseFloat(((count / total) * 100).toFixed(1))
            : count,
      }));
      return {
        title: config.title,
        column: config.column,
        metric: config.metric,
        entries: chartEntries,
      };
    });
  }, [filteredData, dynamicCharts]);

  const sectionAvailability = useMemo((): SectionAvailability => {
    return {
      coverKpis: n > 0,
      dispositionStatus: n > 0 && dispositionData.length > 0,
      funnel: n > 0 && funnelStages.length >= 2,
      additionalInsights:
        n > 0 &&
        (botStats !== null ||
          attemptsData.length > 0 ||
          dynamicChartData.length > 0),
    };
  }, [
    n,
    dispositionData,
    funnelStages,
    botStats,
    attemptsData,
    dynamicChartData,
  ]);

  return {
    kpis,
    bestTimes,
    botStats,
    dispositionData,
    callStatusData,
    hangupByData,
    hourlyChartData,
    funnelStages,
    attemptsData,
    activeFiltersSummary,
    dynamicChartData,
    sectionAvailability,
  };
}
