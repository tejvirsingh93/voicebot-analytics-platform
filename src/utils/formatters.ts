export function fmtNum(n: number | null | undefined): string {
  if (n == null) return "—";
  return Number(n).toLocaleString();
}

export function fmtPct(n: number, denom: number): string {
  if (!denom) return "0.0%";
  return ((n / denom) * 100).toFixed(1) + "%";
}

export function fmtDuration(sec: number | null | undefined): string {
  if (sec == null || isNaN(sec)) return "—";
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function fmtDurationLong(sec: number): string {
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

export const CHART_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

export function getColors(n: number): string[] {
  const out = [];
  for (let i = 0; i < n; i++) out.push(CHART_COLORS[i % CHART_COLORS.length]);
  return out;
}
