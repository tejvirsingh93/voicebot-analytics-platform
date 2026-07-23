import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDashboard } from "../../context/DashboardContext";
import { Button } from "@/components/ui/button";
import { X, CheckCircle, AlertTriangle, Settings } from "lucide-react";
import { fmtNum } from "@/utils/formatters";
import { CONCEPT_VARIANTS } from "@/utils/dataProcessing";

export function QualityBanner() {
  const { rawData, columnMapping } = useDashboard();
  const navigate = useNavigate();
  const [isVisible, setIsVisible] = useState(true);

  if (rawData.length === 0 || !isVisible) return null;

  const n = rawData.length;

  // Dates
  const dates = rawData.map((r) => r._date_parsed).filter(Boolean) as Date[];
  let dateRangeStr = "—";
  if (dates.length > 0) {
    let minT = dates[0].getTime();
    let maxT = minT;
    for (let i = 1; i < dates.length; i++) {
      const t = dates[i].getTime();
      if (t < minT) minT = t;
      if (t > maxT) maxT = t;
    }
    const minD = new Date(minT);
    const maxD = new Date(maxT);
    const fmt = (d: Date) =>
      d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    dateRangeStr =
      minD.toDateString() === maxD.toDateString()
        ? `Single day: ${fmt(minD)}`
        : `${fmt(minD)} → ${fmt(maxD)}`;
  }

  // Null dispositions
  const unknownDisp = rawData.filter(
    (r) => r._disposition_normalized === "UNKNOWN",
  ).length;
  const unknownPct = n > 0 ? ((unknownDisp / n) * 100).toFixed(1) : 0;
  const isUnknownWarn = parseFloat(unknownPct as string) > 5;

  // Unmapped
  const unmapped = Object.keys(CONCEPT_VARIANTS).filter(
    (c) => !columnMapping[c],
  );
  const isUnmappedWarn = unmapped.length > 3;

  return (
    <div className="flex flex-wrap items-center gap-4 bg-background border-b border-border px-6 py-2.5 text-sm w-full transition-colors">
      <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
        <CheckCircle className="w-4 h-4" />
        <span className="text-muted-foreground">Rows loaded:</span>
        <span className="font-mono text-foreground">{fmtNum(n)}</span>
      </div>

      <div className="flex items-center gap-1.5 font-medium">
        <span className="text-muted-foreground">Date range:</span>
        <span className="font-mono text-foreground">{dateRangeStr}</span>
      </div>

      <div
        className={`flex items-center gap-1.5 font-medium ${isUnknownWarn ? "text-amber-500" : "text-emerald-600 dark:text-emerald-400"}`}
      >
        {isUnknownWarn && <AlertTriangle className="w-4 h-4" />}
        <span className="text-muted-foreground">Unknown dispositions:</span>
        <span className="font-mono">
          {fmtNum(unknownDisp)} ({unknownPct}%)
        </span>
      </div>

      <div
        className={`flex items-center gap-1.5 font-medium ${isUnmappedWarn ? "text-rose-500 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}
      >
        {isUnmappedWarn && <AlertTriangle className="w-4 h-4" />}
        <span className="text-muted-foreground">Unmapped columns:</span>
        <span className="font-mono">{unmapped.length}</span>
      </div>

      {unmapped.length > 0 && (
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-xs font-semibold ml-2"
          onClick={() => navigate("/mapping")}
        >
          <Settings className="w-3 h-3 mr-1" />
          Override Mapping
        </Button>
      )}

      <button
        className="ml-auto text-muted-foreground hover:text-foreground transition-colors"
        onClick={() => setIsVisible(false)}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
