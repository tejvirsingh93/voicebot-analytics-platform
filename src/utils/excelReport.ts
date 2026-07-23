import ExcelJS from "exceljs";
import type {
  PdfReportData,
  PdfChartEntry,
  PdfFunnelStage,
  PdfBotStat,
  PdfDynamicChart,
} from "@/hooks/usePdfReportData";
import type { DataRow } from "@/types";

// ── Color palette ──────────────────────────────────────────────────
const C = {
  primary: "1e3a5f",
  primaryLight: "d6e4f0",
  accent: "3b82f6",
  accentLight: "dbeafe",
  green: "16a34a",
  greenLight: "dcfce7",
  amber: "d97706",
  amberLight: "fef3c7",
  rose: "e11d48",
  roseLight: "ffe4e6",
  violet: "7c3aed",
  violetLight: "ede9fe",
  gray50: "f8fafc",
  gray100: "f1f5f9",
  gray200: "e2e8f0",
  gray300: "cbd5e1",
  gray500: "64748b",
  gray700: "334155",
  gray900: "0f172a",
  white: "ffffff",
};

const CHART_FILLS = [C.accent, C.violet, "ec4899", C.green, C.amber];

// ── Style helpers ──────────────────────────────────────────────────
function headerFill(color = C.primary): ExcelJS.Fill {
  return { type: "pattern", pattern: "solid", fgColor: { argb: color } };
}

function lightFill(color = C.gray50): ExcelJS.Fill {
  return { type: "pattern", pattern: "solid", fgColor: { argb: color } };
}

function thinBorder(color = C.gray200): Partial<ExcelJS.Borders> {
  const side: ExcelJS.Border = { style: "thin", color: { argb: color } };
  return { top: side, bottom: side, left: side, right: side };
}

function headerFont(size = 11): Partial<ExcelJS.Font> {
  return { bold: true, color: { argb: C.white }, size, name: "Calibri" };
}

function boldFont(size = 11, color = C.gray900): Partial<ExcelJS.Font> {
  return { bold: true, color: { argb: color }, size, name: "Calibri" };
}

function normalFont(size = 11, color = C.gray700): Partial<ExcelJS.Font> {
  return { bold: false, color: { argb: color }, size, name: "Calibri" };
}

/** Write a section header row (merged, colored bg) */
function writeSectionHeader(
  ws: ExcelJS.Worksheet,
  row: number,
  text: string,
  colSpan: number,
  bgColor = C.primary,
) {
  ws.mergeCells(row, 1, row, colSpan);
  const cell = ws.getCell(row, 1);
  cell.value = text;
  cell.font = headerFont(13);
  cell.fill = headerFill(bgColor);
  cell.alignment = { vertical: "middle", horizontal: "left" };
  ws.getRow(row).height = 28;
  return row + 1;
}

/** Write a sub-header row */
function writeSubHeader(
  ws: ExcelJS.Worksheet,
  row: number,
  text: string,
  colSpan: number,
) {
  ws.mergeCells(row, 1, row, colSpan);
  const cell = ws.getCell(row, 1);
  cell.value = text;
  cell.font = boldFont(12, C.primary);
  cell.alignment = { vertical: "middle" };
  ws.getRow(row).height = 24;
  return row + 1;
}

/** Write a table header row */
function writeTableHeaders(
  ws: ExcelJS.Worksheet,
  row: number,
  headers: string[],
  bgColor = C.primary,
) {
  headers.forEach((h, i) => {
    const cell = ws.getCell(row, i + 1);
    cell.value = h;
    cell.font = headerFont(10);
    cell.fill = headerFill(bgColor);
    cell.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "center" };
    cell.border = thinBorder(bgColor);
  });
  ws.getRow(row).height = 22;
  return row + 1;
}

/** Write a data row with alternating shading */
function writeDataRow(
  ws: ExcelJS.Worksheet,
  row: number,
  values: (string | number | null)[],
  isEven: boolean,
  formats?: (string | null)[],
) {
  values.forEach((v, i) => {
    const cell = ws.getCell(row, i + 1);
    cell.value = v;
    cell.font = normalFont(10);
    cell.alignment = {
      vertical: "middle",
      horizontal: i === 0 ? "left" : "center",
    };
    if (isEven) cell.fill = lightFill(C.gray50);
    cell.border = thinBorder(C.gray200);
    if (formats && formats[i]) cell.numFmt = formats[i]!;
  });
  ws.getRow(row).height = 20;
  return row + 1;
}

/** Write a totals/summary row */
function writeTotalRow(
  ws: ExcelJS.Worksheet,
  row: number,
  values: (string | number | null)[],
  formats?: (string | null)[],
) {
  values.forEach((v, i) => {
    const cell = ws.getCell(row, i + 1);
    cell.value = v;
    cell.font = boldFont(10, C.gray900);
    cell.fill = lightFill(C.gray200);
    cell.alignment = {
      vertical: "middle",
      horizontal: i === 0 ? "left" : "center",
    };
    cell.border = thinBorder(C.gray300);
    if (formats && formats[i]) cell.numFmt = formats[i]!;
  });
  ws.getRow(row).height = 22;
  return row + 1;
}

/** Add a percentage bar using conditional formatting trick — fill a column proportionally */
function addPercentBars(
  ws: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
  col: number,
) {
  ws.addConditionalFormatting({
    ref: `${getCol(col)}${startRow}:${getCol(col)}${endRow}`,
    rules: [
      {
        type: "dataBar",
        priority: 1,
        cfvo: [{ type: "min" }, { type: "max" }],
        color: { argb: C.accentLight },
      } as ExcelJS.DataBarRuleType,
    ],
  });
}

function getCol(n: number): string {
  let s = "";
  while (n > 0) {
    n--;
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26);
  }
  return s;
}

// ── Sheet builders ─────────────────────────────────────────────────

function buildExecutiveSummary(
  wb: ExcelJS.Workbook,
  data: PdfReportData,
  companyName: string,
  filtersSummary: string[],
) {
  const ws = wb.addWorksheet("Executive Summary", {
    properties: { tabColor: { argb: C.primary } },
  });
  ws.columns = [
    { width: 30 },
    { width: 22 },
    { width: 30 },
    { width: 22 },
  ];

  let r = 1;

  // Title
  ws.mergeCells(r, 1, r, 4);
  const titleCell = ws.getCell(r, 1);
  titleCell.value = "Voicebot Analytics Report";
  titleCell.font = boldFont(20, C.primary);
  titleCell.alignment = { vertical: "middle" };
  ws.getRow(r).height = 36;
  r++;

  if (companyName) {
    ws.mergeCells(r, 1, r, 4);
    const coCell = ws.getCell(r, 1);
    coCell.value = companyName;
    coCell.font = boldFont(14, C.gray500);
    r++;
  }

  ws.mergeCells(r, 1, r, 4);
  ws.getCell(r, 1).value = `Generated: ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`;
  ws.getCell(r, 1).font = normalFont(10, C.gray500);
  r += 2;

  // Active filters
  if (filtersSummary.length > 0) {
    r = writeSubHeader(ws, r, "Active Filters", 4);
    ws.mergeCells(r, 1, r, 4);
    ws.getCell(r, 1).value = filtersSummary.join("  |  ");
    ws.getCell(r, 1).font = normalFont(10, C.amber);
    ws.getCell(r, 1).fill = lightFill(C.amberLight);
    ws.getCell(r, 1).border = thinBorder(C.amber);
    r += 2;
  }

  // KPIs
  r = writeSectionHeader(ws, r, "Key Performance Indicators", 4);
  r = writeTableHeaders(ws, r, ["Metric", "Value", "Detail", ""]);
  data.kpis.forEach((kpi, i) => {
    r = writeDataRow(ws, r, [kpi.label, kpi.value, kpi.sub, null], i % 2 === 0);
  });
  r++;

  // Best Times to Call
  if (data.bestTimes && data.bestTimes.length > 0) {
    r = writeSectionHeader(ws, r, "Best Times to Call", 4, "b45309");
    r = writeTableHeaders(ws, r, ["Rank", "Time", "Connectivity %", "Calls (Connected / Total)"], "b45309");
    data.bestTimes.forEach((t, i) => {
      r = writeDataRow(
        ws,
        r,
        [`#${i + 1}`, t.label, `${t.rate.toFixed(1)}%`, `${t.connected.toLocaleString()} / ${t.total.toLocaleString()}`],
        i % 2 === 0,
      );
    });
  }

  return ws;
}

function buildDispositionStatus(wb: ExcelJS.Workbook, data: PdfReportData) {
  const ws = wb.addWorksheet("Disposition & Status", {
    properties: { tabColor: { argb: C.accent } },
  });
  ws.columns = [
    { width: 30 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
    { width: 4 },
    { width: 30 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
  ];

  let r = 1;

  // ── Left side: Disposition Breakdown ──
  const buildBreakdownTable = (
    title: string,
    chartData: PdfChartEntry[],
    startCol: number,
    color: string,
  ) => {
    let row = 1;

    // Section header
    ws.mergeCells(row, startCol, row, startCol + 3);
    const hCell = ws.getCell(row, startCol);
    hCell.value = title;
    hCell.font = headerFont(13);
    hCell.fill = headerFill(color);
    hCell.alignment = { vertical: "middle" };
    ws.getRow(row).height = 28;
    row++;

    const headers = ["Name", "Count", "%", "Visual"];
    headers.forEach((h, i) => {
      const cell = ws.getCell(row, startCol + i);
      cell.value = h;
      cell.font = headerFont(10);
      cell.fill = headerFill(color);
      cell.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "center" };
      cell.border = thinBorder(color);
    });
    ws.getRow(row).height = 22;
    row++;

    const total = chartData.reduce((s, d) => s + d.value, 0);
    const dataStartRow = row;

    chartData.forEach((d, i) => {
      const pct = total > 0 ? (d.value / total) * 100 : 0;
      const cell1 = ws.getCell(row, startCol);
      cell1.value = d.name;
      cell1.font = normalFont(10);
      cell1.alignment = { vertical: "middle" };
      if (i % 2 === 0) cell1.fill = lightFill(C.gray50);
      cell1.border = thinBorder(C.gray200);

      const cell2 = ws.getCell(row, startCol + 1);
      cell2.value = d.value;
      cell2.font = normalFont(10);
      cell2.numFmt = "#,##0";
      cell2.alignment = { vertical: "middle", horizontal: "center" };
      if (i % 2 === 0) cell2.fill = lightFill(C.gray50);
      cell2.border = thinBorder(C.gray200);

      const cell3 = ws.getCell(row, startCol + 2);
      cell3.value = pct / 100;
      cell3.font = normalFont(10);
      cell3.numFmt = "0.0%";
      cell3.alignment = { vertical: "middle", horizontal: "center" };
      if (i % 2 === 0) cell3.fill = lightFill(C.gray50);
      cell3.border = thinBorder(C.gray200);

      const cell4 = ws.getCell(row, startCol + 3);
      cell4.value = pct / 100;
      cell4.font = normalFont(10);
      cell4.numFmt = "0.0%";
      cell4.alignment = { vertical: "middle", horizontal: "center" };
      if (i % 2 === 0) cell4.fill = lightFill(C.gray50);
      cell4.border = thinBorder(C.gray200);

      ws.getRow(row).height = 20;
      row++;
    });

    // Add data bars on the visual column
    if (chartData.length > 0) {
      addPercentBars(ws, dataStartRow, row - 1, startCol + 3);
    }

    // Total row
    const tCells = [startCol, startCol + 1, startCol + 2, startCol + 3];
    const tVals: (string | number)[] = ["TOTAL", total, 1, 1];
    const tFmts = [null, "#,##0", "0.0%", null];
    tCells.forEach((col, i) => {
      const cell = ws.getCell(row, col);
      cell.value = tVals[i];
      cell.font = boldFont(10, C.gray900);
      cell.fill = lightFill(C.gray200);
      cell.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "center" };
      cell.border = thinBorder(C.gray300);
      if (tFmts[i]) cell.numFmt = tFmts[i]!;
    });

    return row + 1;
  };

  // Build both side-by-side tables
  const dispEndRow = buildBreakdownTable("Disposition Breakdown", data.dispositionData, 1, C.primary);
  buildBreakdownTable("Call Status Breakdown", data.callStatusData, 6, C.accent);

  // Hangup By below disposition (if data exists)
  if (data.hangupByData.length > 0) {
    r = Math.max(dispEndRow, data.callStatusData.length + 5) + 2;

    // Full-width hangup table
    r = writeSectionHeader(ws, r, "Call Hangup By Breakdown", 9, C.violet);
    r = writeTableHeaders(ws, r, ["Hangup By", "Count", "%", "Visual", "", "", "", "", ""], C.violet);

    const total = data.hangupByData.reduce((s, d) => s + d.value, 0);
    const barStart = r;

    data.hangupByData.forEach((d, i) => {
      const pct = total > 0 ? (d.value / total) * 100 : 0;
      r = writeDataRow(
        ws,
        r,
        [d.name, d.value, pct / 100, pct / 100, null, null, null, null, null],
        i % 2 === 0,
        [null, "#,##0", "0.0%", "0.0%", null, null, null, null, null],
      );
    });

    if (data.hangupByData.length > 0) {
      addPercentBars(ws, barStart, r - 1, 4);
    }

    r = writeTotalRow(
      ws, r,
      ["TOTAL", total, 1, null, null, null, null, null, null],
      [null, "#,##0", "0.0%", null, null, null, null, null, null],
    );
  }

  return ws;
}

function buildFunnelAnalysis(wb: ExcelJS.Workbook, stages: PdfFunnelStage[]) {
  if (stages.length < 2) return null;

  const ws = wb.addWorksheet("Funnel Analysis", {
    properties: { tabColor: { argb: C.green } },
  });
  ws.columns = [
    { width: 8 },
    { width: 30 },
    { width: 16 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 24 },
  ];

  let r = 1;
  r = writeSectionHeader(ws, r, "Conversion Funnel", 7, C.green);
  r = writeTableHeaders(
    ws, r,
    ["Stage", "Label", "Count", "% of Previous", "% of Total", "Drop-off", "Visual Bar"],
    C.green,
  );

  const total = stages[0].count;
  const barStart = r;

  stages.forEach((s, i) => {
    const prevCount = i === 0 ? s.count : stages[i - 1].count;
    const pctPrev = prevCount > 0 ? s.count / prevCount : 0;
    const pctTotal = total > 0 ? s.count / total : 0;
    const dropOff = i === 0 ? 0 : prevCount - s.count;

    r = writeDataRow(
      ws,
      r,
      [s.stage, s.label, s.count, pctPrev, pctTotal, dropOff, pctTotal],
      i % 2 === 0,
      [null, null, "#,##0", "0.0%", "0.0%", "#,##0", "0.0%"],
    );

    // Color-code funnel stages — green for high retention, amber/red for drops
    if (i > 0 && pctPrev < 0.3) {
      const cell = ws.getCell(r - 1, 4);
      cell.font = boldFont(10, C.rose);
    } else if (i > 0 && pctPrev < 0.6) {
      const cell = ws.getCell(r - 1, 4);
      cell.font = boldFont(10, C.amber);
    }
  });

  // Add data bar to visual column
  if (stages.length > 0) {
    addPercentBars(ws, barStart, r - 1, 7);
  }

  // Summary stats below
  r += 2;
  r = writeSubHeader(ws, r, "Funnel Summary", 7);

  const firstCount = stages[0].count;
  const lastCount = stages[stages.length - 1].count;
  const overallConversion = firstCount > 0 ? (lastCount / firstCount) * 100 : 0;
  const totalDropOff = firstCount - lastCount;

  const summaryRows: [string, string][] = [
    ["Total Stages", String(stages.length)],
    ["Entry Count", firstCount.toLocaleString()],
    ["Final Count", lastCount.toLocaleString()],
    ["Overall Conversion", `${overallConversion.toFixed(1)}%`],
    ["Total Drop-off", totalDropOff.toLocaleString()],
  ];

  summaryRows.forEach(([label, value], i) => {
    r = writeDataRow(ws, r, [null, label, value, null, null, null, null], i % 2 === 0);
  });

  return ws;
}

function buildHourlyAnalysis(wb: ExcelJS.Workbook, data: PdfReportData) {
  const hourlyAgg = data.hourlyChartData.aggregate;
  const statuses = data.hourlyChartData.statuses;
  if (hourlyAgg.length === 0) return null;

  const ws = wb.addWorksheet("Hourly Analysis", {
    properties: { tabColor: { argb: "06b6d4" } },
  });

  const cols: Partial<ExcelJS.Column>[] = [
    { width: 12 },
    { width: 14 },
  ];
  statuses.forEach(() => cols.push({ width: 16 }));
  cols.push({ width: 16 }); // bar column
  ws.columns = cols;

  let r = 1;
  const totalCols = statuses.length + 3;

  r = writeSectionHeader(ws, r, "Hourly Call Volume (Aggregated)", totalCols, "06b6d4");

  const headers = ["Hour", "Total", ...statuses.map((s) => s.label), "Volume"];
  r = writeTableHeaders(ws, r, headers, "06b6d4");

  const barStart = r;

  hourlyAgg.forEach((entry, i) => {
    const vals: (string | number | null)[] = [
      entry.time,
      entry.total,
      ...statuses.map((s) => (entry[s.key] as number) || 0),
      entry.total,
    ];
    const fmts: (string | null)[] = [
      null,
      "#,##0",
      ...statuses.map(() => "#,##0"),
      "#,##0",
    ];
    r = writeDataRow(ws, r, vals, i % 2 === 0, fmts);
  });

  // Data bars on volume column
  addPercentBars(ws, barStart, r - 1, totalCols);

  // Totals
  const grandTotal = hourlyAgg.reduce((s, e) => s + e.total, 0);
  const totalVals: (string | number | null)[] = [
    "TOTAL",
    grandTotal,
    ...statuses.map((s) => s.total),
    null,
  ];
  const totalFmts: (string | null)[] = [
    null,
    "#,##0",
    ...statuses.map(() => "#,##0"),
    null,
  ];
  r = writeTotalRow(ws, r, totalVals, totalFmts);

  // Best Times highlight
  if (data.bestTimes && data.bestTimes.length > 0) {
    r += 2;
    r = writeSectionHeader(ws, r, "Peak Hours (Highest Connectivity)", totalCols, "b45309");
    r = writeTableHeaders(ws, r, ["Rank", "Hour", "Total Calls", "Connected", "Connectivity %", ...statuses.slice(2).map(() => ""), ""], "b45309");

    data.bestTimes.forEach((t, i) => {
      const vals: (string | number | null)[] = [
        `#${i + 1}`,
        t.label,
        t.total,
        t.connected,
        t.rate / 100,
        ...statuses.slice(2).map(() => null),
        null,
      ];
      const fmts: (string | null)[] = [
        null, null, "#,##0", "#,##0", "0.0%",
        ...statuses.slice(2).map(() => null),
        null,
      ];
      r = writeDataRow(ws, r, vals, i % 2 === 0, fmts);
    });
  }

  // Timeline section
  const timeline = data.hourlyChartData.timeline;
  if (timeline.length > 0) {
    r += 2;
    r = writeSectionHeader(ws, r, "Hourly Call Volume (Timeline)", totalCols, "06b6d4");

    const tlHeaders = ["Date & Hour", "Total", ...statuses.map((s) => s.label), "Volume"];
    r = writeTableHeaders(ws, r, tlHeaders, "06b6d4");

    const tlBarStart = r;

    timeline.forEach((entry, i) => {
      // Format the time nicely
      let displayTime = entry.time;
      const d = new Date(entry.time);
      if (!isNaN(d.getTime())) {
        displayTime = `${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} ${String(d.getHours()).padStart(2, "0")}:00`;
      }

      const vals: (string | number | null)[] = [
        displayTime,
        entry.total,
        ...statuses.map((s) => (entry[s.key] as number) || 0),
        entry.total,
      ];
      const fmts: (string | null)[] = [
        null,
        "#,##0",
        ...statuses.map(() => "#,##0"),
        "#,##0",
      ];
      r = writeDataRow(ws, r, vals, i % 2 === 0, fmts);
    });

    addPercentBars(ws, tlBarStart, r - 1, totalCols);
  }

  return ws;
}

function buildBotPerformance(wb: ExcelJS.Workbook, botStats: PdfBotStat[] | null) {
  if (!botStats || botStats.length === 0) return null;

  const ws = wb.addWorksheet("Bot Performance", {
    properties: { tabColor: { argb: C.violet } },
  });
  ws.columns = [
    { width: 8 },
    { width: 24 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
    { width: 16 },
  ];

  let r = 1;
  r = writeSectionHeader(ws, r, "Bot Phone Performance", 6, C.violet);
  r = writeTableHeaders(ws, r, ["#", "Bot Number", "Attempts", "Answered", "Connectivity %", "Performance"], C.violet);

  const barStart = r;

  botStats.forEach((bot, i) => {
    r = writeDataRow(
      ws,
      r,
      [i + 1, bot.botNum, bot.attempts, bot.answered, bot.connectivity / 100, bot.connectivity / 100],
      i % 2 === 0,
      [null, null, "#,##0", "#,##0", "0.0%", "0.0%"],
    );

    // Color-code connectivity
    const connCell = ws.getCell(r - 1, 5);
    if (bot.connectivity >= 20) {
      connCell.font = boldFont(10, C.green);
    } else if (bot.connectivity >= 10) {
      connCell.font = boldFont(10, C.amber);
    } else {
      connCell.font = boldFont(10, C.rose);
    }
  });

  addPercentBars(ws, barStart, r - 1, 6);

  // Totals
  const totalAttempts = botStats.reduce((s, b) => s + b.attempts, 0);
  const totalAnswered = botStats.reduce((s, b) => s + b.answered, 0);
  const avgConn = totalAttempts > 0 ? totalAnswered / totalAttempts : 0;
  r = writeTotalRow(
    ws, r,
    [null, "TOTAL / AVG", totalAttempts, totalAnswered, avgConn, null],
    [null, null, "#,##0", "#,##0", "0.0%", null],
  );

  // Summary
  r += 2;
  r = writeSubHeader(ws, r, "Bot Performance Summary", 6);
  const best = botStats.reduce((a, b) => (a.connectivity > b.connectivity ? a : b));
  const worst = botStats.reduce((a, b) => (a.connectivity < b.connectivity ? a : b));
  const summaryItems: [string, string][] = [
    ["Total Bots", String(botStats.length)],
    ["Best Performing", `${best.botNum} (${best.connectivity.toFixed(1)}%)`],
    ["Lowest Performing", `${worst.botNum} (${worst.connectivity.toFixed(1)}%)`],
    ["Average Connectivity", `${(avgConn * 100).toFixed(1)}%`],
  ];

  summaryItems.forEach(([label, value], i) => {
    r = writeDataRow(ws, r, [null, label, value, null, null, null], i % 2 === 0);
  });

  return ws;
}

function buildAttemptsDistribution(wb: ExcelJS.Workbook, attemptsData: PdfChartEntry[]) {
  if (attemptsData.length === 0) return null;

  const ws = wb.addWorksheet("Attempts Distribution", {
    properties: { tabColor: { argb: C.amber } },
  });
  ws.columns = [
    { width: 24 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
    { width: 18 },
  ];

  let r = 1;
  r = writeSectionHeader(ws, r, "Call Attempts Distribution", 5, C.amber);
  r = writeTableHeaders(ws, r, ["Attempt", "Count", "%", "Cumulative %", "Visual"], C.amber);

  const total = attemptsData.reduce((s, d) => s + d.value, 0);
  const barStart = r;
  let cumulative = 0;

  attemptsData.forEach((d, i) => {
    const pct = total > 0 ? d.value / total : 0;
    cumulative += pct;
    r = writeDataRow(
      ws,
      r,
      [d.name, d.value, pct, cumulative, pct],
      i % 2 === 0,
      [null, "#,##0", "0.0%", "0.0%", "0.0%"],
    );
  });

  addPercentBars(ws, barStart, r - 1, 5);

  r = writeTotalRow(
    ws, r,
    ["TOTAL", total, 1, null, null],
    [null, "#,##0", "0.0%", null, null],
  );

  return ws;
}

function buildDynamicInsights(wb: ExcelJS.Workbook, charts: PdfDynamicChart[]) {
  if (charts.length === 0) return null;

  const ws = wb.addWorksheet("Custom Analysis", {
    properties: { tabColor: { argb: "ec4899" } },
  });
  ws.columns = [
    { width: 30 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
    { width: 4 },
    { width: 30 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
  ];

  let r = 1;

  charts.forEach((chart, chartIdx) => {
    const startCol = chartIdx % 2 === 0 ? 1 : 6;
    if (chartIdx % 2 === 0 && chartIdx > 0) r += 2;

    const localR = chartIdx % 2 === 0 ? r : r; // same row for side-by-side
    let row = localR;

    // Title
    ws.mergeCells(row, startCol, row, startCol + 3);
    const hCell = ws.getCell(row, startCol);
    hCell.value = chart.title;
    hCell.font = headerFont(12);
    hCell.fill = headerFill(CHART_FILLS[chartIdx % CHART_FILLS.length]);
    hCell.alignment = { vertical: "middle" };
    ws.getRow(row).height = 26;
    row++;

    // Sub info
    ws.mergeCells(row, startCol, row, startCol + 3);
    ws.getCell(row, startCol).value = `Column: ${chart.column}  |  Metric: ${chart.metric}`;
    ws.getCell(row, startCol).font = normalFont(9, C.gray500);
    row++;

    // Headers
    const hdrs = ["Value", "Count", "%", "Visual"];
    hdrs.forEach((h, i) => {
      const cell = ws.getCell(row, startCol + i);
      cell.value = h;
      cell.font = headerFont(10);
      cell.fill = headerFill(CHART_FILLS[chartIdx % CHART_FILLS.length]);
      cell.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "center" };
      cell.border = thinBorder(C.gray300);
    });
    ws.getRow(row).height = 22;
    row++;

    const total = chart.entries.reduce((s, e) => s + e.value, 0);
    const barStart = row;

    chart.entries.forEach((entry, i) => {
      const rawValue = entry.value;
      const pct = chart.metric === "PERCENTAGE" ? entry.value / 100 : total > 0 ? entry.value / total : 0;

      [entry.name, rawValue, pct, pct].forEach((v, ci) => {
        const cell = ws.getCell(row, startCol + ci);
        cell.value = v;
        cell.font = normalFont(10);
        cell.alignment = { vertical: "middle", horizontal: ci === 0 ? "left" : "center" };
        if (i % 2 === 0) cell.fill = lightFill(C.gray50);
        cell.border = thinBorder(C.gray200);
        if (ci === 1) cell.numFmt = chart.metric === "PERCENTAGE" ? "0.0" : "#,##0";
        if (ci >= 2) cell.numFmt = "0.0%";
      });
      ws.getRow(row).height = 20;
      row++;
    });

    if (chart.entries.length > 0) {
      addPercentBars(ws, barStart, row - 1, startCol + 3);
    }

    // Update r for next pair
    if (chartIdx % 2 === 0) {
      // Will be updated when the pair is done
    }
    if (chartIdx % 2 === 1 || chartIdx === charts.length - 1) {
      r = row;
    }
  });

  return ws;
}

function buildFullDataset(
  wb: ExcelJS.Workbook,
  filteredData: DataRow[],
  allColumns: string[],
) {
  const ws = wb.addWorksheet("Full Dataset", {
    properties: { tabColor: { argb: C.gray500 } },
  });

  const visibleCols = allColumns.filter((c) => !c.startsWith("_"));
  ws.columns = visibleCols.map((col) => ({
    width: Math.max(col.length + 4, 14),
  }));

  // Header
  visibleCols.forEach((col, i) => {
    const cell = ws.getCell(1, i + 1);
    cell.value = col;
    cell.font = headerFont(10);
    cell.fill = headerFill(C.gray700);
    cell.alignment = { vertical: "middle" };
    cell.border = thinBorder(C.gray500);
  });
  ws.getRow(1).height = 24;

  // Freeze top row
  ws.views = [{ state: "frozen", ySplit: 1, xSplit: 0 }];

  // Data rows
  filteredData.forEach((row, ri) => {
    visibleCols.forEach((col, ci) => {
      const cell = ws.getCell(ri + 2, ci + 1);
      const val = row[col];
      cell.value = val != null ? String(val) : "";
      cell.font = normalFont(9);
      if (ri % 2 === 0) cell.fill = lightFill(C.gray50);
      cell.border = thinBorder(C.gray200);
    });
  });

  // Auto-filter
  if (visibleCols.length > 0 && filteredData.length > 0) {
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: filteredData.length + 1, column: visibleCols.length },
    };
  }

  return ws;
}

// ── Main export function ───────────────────────────────────────────

export type ExcelSectionKey =
  | "summary"
  | "disposition"
  | "funnel"
  | "hourly"
  | "botPerformance"
  | "attempts"
  | "customAnalysis"
  | "fullDataset";

export const EXCEL_SECTION_LABELS: Record<ExcelSectionKey, string> = {
  summary: "Executive Summary & KPIs",
  disposition: "Disposition & Status Analysis",
  funnel: "Funnel Analysis",
  hourly: "Hourly Call Volume",
  botPerformance: "Bot Performance",
  attempts: "Attempts Distribution",
  customAnalysis: "Custom Analysis",
  fullDataset: "Full Dataset",
};

export interface ExcelExportOptions {
  sections: Record<ExcelSectionKey, boolean>;
  onProgress?: (message: string, pct: number) => void;
}

export async function generateComprehensiveExcel(
  reportData: PdfReportData,
  filteredData: DataRow[],
  allColumns: string[],
  companyName: string,
  options: ExcelExportOptions,
): Promise<void> {
  const { sections, onProgress } = options;
  const wb = new ExcelJS.Workbook();
  wb.creator = "ORI Voicebot Analytics";
  wb.created = new Date();
  wb.properties.date1904 = false;

  const enabledSteps = (Object.keys(sections) as ExcelSectionKey[]).filter(
    (k) => sections[k],
  );
  const totalSteps = enabledSteps.length + 1; // +1 for finalizing
  let step = 0;

  const tick = async (label: string) => {
    step++;
    onProgress?.(`Building: ${label}...`, Math.round((step / totalSteps) * 100));
    await new Promise((r) => setTimeout(r, 0));
  };

  if (sections.summary) {
    await tick("Executive Summary");
    buildExecutiveSummary(wb, reportData, companyName, reportData.activeFiltersSummary);
  }
  if (sections.disposition) {
    await tick("Disposition & Status");
    buildDispositionStatus(wb, reportData);
  }
  if (sections.funnel) {
    await tick("Funnel Analysis");
    buildFunnelAnalysis(wb, reportData.funnelStages);
  }
  if (sections.hourly) {
    await tick("Hourly Analysis");
    buildHourlyAnalysis(wb, reportData);
  }
  if (sections.botPerformance) {
    await tick("Bot Performance");
    buildBotPerformance(wb, reportData.botStats);
  }
  if (sections.attempts) {
    await tick("Attempts Distribution");
    buildAttemptsDistribution(wb, reportData.attemptsData);
  }
  if (sections.customAnalysis) {
    await tick("Custom Analysis");
    buildDynamicInsights(wb, reportData.dynamicChartData);
  }
  if (sections.fullDataset) {
    await tick("Full Dataset");
    buildFullDataset(wb, filteredData, allColumns);
  }

  await tick("Finalizing");

  // Generate and download
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `voicebot_comprehensive_report_${new Date().toISOString().split("T")[0]}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
