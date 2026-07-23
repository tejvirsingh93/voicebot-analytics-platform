import type { DataRow, ColumnMapping } from "../types";

export interface KpiRaw {
  totalAttempts: number;
  uniqueContacts: number;
  connected: number;
  connPct: string;
  uniqueConnectedContacts: number;
  uniqueConnPct: string;
  avgDur: number;
  totalMin: number | null;
  dateRange: string;
}

export function computeKpis(
  filteredData: DataRow[],
  columnMapping: ColumnMapping,
): KpiRaw {
  const n = filteredData.length;
  if (n === 0) {
    return {
      totalAttempts: 0,
      uniqueContacts: 0,
      connected: 0,
      connPct: "0.0",
      uniqueConnectedContacts: 0,
      uniqueConnPct: "0.0",
      avgDur: 0,
      totalMin: null,
      dateRange: "—",
    };
  }

  const phoneCol = columnMapping.phone_number;
  const uniqueContacts = phoneCol
    ? new Set(filteredData.map((r) => r[phoneCol])).size
    : n;

  const durCol = columnMapping.duration_sec;
  const connected = durCol
    ? filteredData.filter((r) => {
        const v = parseFloat(r[durCol]);
        return !isNaN(v) && v > 0;
      }).length
    : 0;
  const connPct = n > 0 ? ((connected / n) * 100).toFixed(1) : "0.0";

  let uniqueConnectedContacts = 0;
  if (phoneCol && durCol) {
    const connectedPhones = new Set(
      filteredData
        .filter((r) => {
          const v = parseFloat(r[durCol]);
          return !isNaN(v) && v > 0;
        })
        .map((r) => r[phoneCol]),
    );
    uniqueConnectedContacts = connectedPhones.size;
  } else if (!phoneCol && durCol) {
    uniqueConnectedContacts = connected;
  }
  const uniqueConnPct =
    uniqueContacts > 0
      ? ((uniqueConnectedContacts / uniqueContacts) * 100).toFixed(1)
      : "0.0";

  const durations = durCol
    ? filteredData
        .map((r) => parseFloat(r[durCol]))
        .filter((v) => !isNaN(v) && v > 0)
    : [];
  const avgDur = durations.length
    ? durations.reduce((a, b) => a + b, 0) / durations.length
    : 0;

  const minCol = columnMapping.minutes_deducted;
  const totalMin = minCol
    ? filteredData.reduce((s, r) => s + (parseFloat(r[minCol]) || 0), 0)
    : null;

  const dateCol = columnMapping.creation_date;
  let dateRange = "—";
  if (dateCol) {
    const dates = filteredData
      .map((r) => r._date_parsed)
      .filter(Boolean) as Date[];
    if (dates.length > 0) {
      let minT = dates[0].getTime();
      let maxT = minT;
      for (let i = 1; i < dates.length; i++) {
        const t = dates[i].getTime();
        if (t < minT) minT = t;
        if (t > maxT) maxT = t;
      }
      const mn = new Date(minT);
      const mx = new Date(maxT);
      const fmt = (d: Date) =>
        d.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
      dateRange =
        mn.toDateString() === mx.toDateString()
          ? fmt(mn)
          : `${fmt(mn)} → ${fmt(mx)}`;
    }
  }

  return {
    totalAttempts: n,
    uniqueContacts,
    connected,
    connPct,
    uniqueConnectedContacts,
    uniqueConnPct,
    avgDur,
    totalMin,
    dateRange,
  };
}
