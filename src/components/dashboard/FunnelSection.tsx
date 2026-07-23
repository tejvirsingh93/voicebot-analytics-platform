import { useState, useMemo } from "react";
import { useDashboard } from "../../context/DashboardContext";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, Plus, Settings2, Trash2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MultiSelect } from "../filters/MultiSelect";
import { fmtNum, fmtPct } from "@/utils/formatters";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type { CustomStage } from "@/types";

export function FunnelSection() {
  const {
    filteredData,
    columnMapping,
    allColumns,
    funnelConfig,
    updateFunnelConfig,
    uniqueDispositions,
  } = useDashboard();
  const [isConfigOpen, setIsConfigOpen] = useState(true);

  const [s3, setS3] = useState(funnelConfig.stage3?.toString() || "");
  const [s4, setS4] = useState(funnelConfig.stage4?.toString() || "");
  const [actualConv, setActualConv] = useState(
    funnelConfig.actualConv?.toString() || "",
  );
  const [expConvDisp, setExpConvDisp] = useState<string[] | null>(
    funnelConfig.expConvDispositions,
  );

  // Custom stages local state before applying
  const [localCustomStages, setLocalCustomStages] = useState<CustomStage[]>(
    funnelConfig.customStages || [],
  );

  // Unique values per column used by custom stages, to power the Value dropdown.
  // Keyed on the set of columns in play so editing a value doesn't recompute.
  const columnsKey = localCustomStages.map((s) => s.column).join("|");
  const uniqueValuesByColumn = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const stage of localCustomStages) {
      const col = stage.column;
      if (!col || map[col]) continue;
      map[col] = Array.from(
        new Set(
          filteredData
            .map((r) => String(r[col] ?? "").trim())
            .filter((v) => v !== ""),
        ),
      ).sort((a, b) => a.localeCompare(b));
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredData, columnsKey]);

  const addCustomStage = () => {
    setLocalCustomStages([
      ...localCustomStages,
      {
        id: `stage_${Date.now()}`,
        name: `Custom Stage ${localCustomStages.length + 1}`,
        column: allColumns[0] || "",
        operator: "equals",
        value: "",
      },
    ]);
  };

  const removeCustomStage = (id: string) => {
    setLocalCustomStages(localCustomStages.filter((s) => s.id !== id));
  };

  const updateCustomStage = (id: string, updates: Partial<CustomStage>) => {
    setLocalCustomStages(
      localCustomStages.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    );
  };

  const applyConfig = () => {
    const p3 = s3 === "" ? null : parseInt(s3);
    const p4 = s4 === "" ? null : parseInt(s4);
    const pActual = actualConv === "" ? null : parseInt(actualConv);

    updateFunnelConfig({
      stage3: p3 !== null && isNaN(p3) ? null : p3,
      stage4: p4 !== null && isNaN(p4) ? null : p4,
      actualConv: pActual !== null && isNaN(pActual) ? null : pActual,
      expConvDispositions: expConvDisp || [],
      customStages: [...localCustomStages],
    });
  };

  if (!filteredData.length) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <div className="text-4xl mb-4">📂</div>
        <h3 className="text-lg font-bold text-foreground">
          Load a file to see the funnel
        </h3>
        <p>Upload a campaign report and configure the funnel stages above.</p>
      </div>
    );
  }

  // Calculate funnel data
  const durCol = columnMapping.duration_sec;
  const fc = funnelConfig;

  let baseData = filteredData;
  if (fc.viewMode === "unique" && columnMapping.phone_number) {
    const seen = new Set();
    baseData = filteredData.filter((r) => {
      const p = r[columnMapping.phone_number!];
      if (seen.has(p)) return false;
      seen.add(p);
      return true;
    });
  }

  interface StageItem {
    label: string;
    count: number;
    stage: number;
  }
  const stages: StageItem[] = [];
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

  let lastCount = s2Count;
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
    lastCount = lastData.length;
    stages.push({
      label: `Engaged (> ${fc.stage3}s)`,
      count: lastCount,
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
    lastCount = lastData.length;
    stages.push({
      label: `Conversation (> ${fc.stage4}s)`,
      count: lastCount,
      stage: currentStageIndex++,
    });
  }

  // Custom Stages added sequentially after the duration stages
  let currentCustomData = lastData;

  if (fc.customStages && fc.customStages.length > 0) {
    fc.customStages.forEach((stage) => {
      currentCustomData = currentCustomData.filter((row) => {
        const rowVal = row[stage.column];
        if (rowVal === undefined || rowVal === null) return false;

        const rowStr = String(rowVal).trim().toLowerCase();
        const valStr = stage.value.trim().toLowerCase();

        switch (stage.operator) {
          case "equals":
            return rowStr === valStr;
          case "not_equals":
            return rowStr !== valStr;
          case "contains":
            return rowStr.includes(valStr);
          case "greater_than": {
            const rowNum = parseFloat(String(rowVal));
            const valNum = parseFloat(stage.value);
            return !isNaN(rowNum) && !isNaN(valNum) && rowNum > valNum;
          }
          case "less_than": {
            const rowNum = parseFloat(String(rowVal));
            const valNum = parseFloat(stage.value);
            return !isNaN(rowNum) && !isNaN(valNum) && rowNum < valNum;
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

  // Expected Conversion filters based on the contacts surviving ALL previous stages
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

  return (
    <div className="p-6 space-y-6">
      {/* CONFIGURATION CARD */}
      <Card className="overflow-hidden border-border bg-card transition-colors">
        <div
          className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors"
          onClick={() => setIsConfigOpen(!isConfigOpen)}
        >
          <div className="flex items-center gap-2 font-bold text-sm text-foreground">
            <Settings2 className="w-4 h-4" />
            Funnel Configuration
          </div>
          {isConfigOpen ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </div>

        {isConfigOpen && (
          <CardContent className="p-6 border-t border-border bg-muted/20">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  Engaged Threshold (sec)
                  <InfoTooltip content="Minimum connected duration required to be counted as Engaged. Leave empty to skip." />
                </label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    value={s3}
                    onChange={(e) => setS3(e.target.value)}
                    min="0"
                    className="h-9"
                    placeholder="e.g. 15"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 text-muted-foreground hover:text-rose-500 shrink-0"
                    onClick={() => setS3("")}
                    title="Clear"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  Conversation Threshold (sec)
                  <InfoTooltip content="Minimum connected duration required to be counted as a Conversation. Leave empty to skip." />
                </label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    value={s4}
                    onChange={(e) => setS4(e.target.value)}
                    min="0"
                    className="h-9"
                    placeholder="e.g. 60"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 text-muted-foreground hover:text-rose-500 shrink-0"
                    onClick={() => setS4("")}
                    title="Clear"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  Expected Conversion
                  <InfoTooltip content="Select which dispositions count as expected system conversions." />
                </label>
                <MultiSelect
                  options={uniqueDispositions}
                  selectedValues={expConvDisp}
                  onChange={setExpConvDisp}
                  placeholder="Select dispositions..."
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  Actual Conversion (Manual)
                  <InfoTooltip content="Manually enter the actual final conversion/sales number to compare against expected system conversions. Leave empty to skip." />
                </label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    value={actualConv}
                    onChange={(e) => setActualConv(e.target.value)}
                    placeholder="e.g. 742"
                    min="0"
                    className="h-9"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 text-muted-foreground hover:text-rose-500 shrink-0"
                    onClick={() => setActualConv("")}
                    title="Clear"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            <div className="mb-6 pt-4 border-t border-border/50">
              <div className="flex items-center justify-between mb-4">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                  Additional Custom Stages
                </label>
                <InfoTooltip content="Add custom filters that will sequentially apply to the contacts remaining after the duration stages." />
              </div>

              <div className="space-y-4">
                {localCustomStages.map((stage, idx) => (
                  <div
                    key={stage.id}
                    className="flex flex-col sm:flex-row gap-3 items-end bg-background p-3 rounded-md border border-border"
                  >
                    <div className="w-8 shrink-0 flex items-center justify-center font-bold text-muted-foreground self-center sm:self-auto h-9">
                      {idx + 1}.
                    </div>
                    <div className="flex-1 space-y-2 w-full">
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                        Stage Name
                      </label>
                      <Input
                        value={stage.name}
                        onChange={(e) =>
                          updateCustomStage(stage.id, { name: e.target.value })
                        }
                        placeholder="e.g. Interested"
                        className="h-9"
                      />
                    </div>
                    <div className="flex-1 space-y-2 w-full">
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                        Column
                      </label>
                      <Select
                        value={stage.column}
                        onValueChange={(val) =>
                          updateCustomStage(stage.id, {
                            column: val,
                            value: "",
                          })
                        }
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="Select column" />
                        </SelectTrigger>
                        <SelectContent>
                          {allColumns.map((col) => (
                            <SelectItem key={col} value={col}>
                              {col}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-1 space-y-2 w-full">
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                        Condition
                      </label>
                      <Select
                        value={stage.operator}
                        onValueChange={(val) =>
                          updateCustomStage(stage.id, {
                            operator: val as CustomStage["operator"],
                          })
                        }
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="Select operator" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="equals">Equals</SelectItem>
                          <SelectItem value="not_equals">Not Equals</SelectItem>
                          <SelectItem value="contains">Contains</SelectItem>
                          <SelectItem value="greater_than">
                            Greater Than (&gt;)
                          </SelectItem>
                          <SelectItem value="less_than">
                            Less Than (&lt;)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-1 space-y-2 w-full">
                      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                        Value
                      </label>
                      {stage.operator === "greater_than" ||
                      stage.operator === "less_than" ? (
                        <Input
                          type="number"
                          value={stage.value}
                          onChange={(e) =>
                            updateCustomStage(stage.id, {
                              value: e.target.value,
                            })
                          }
                          placeholder="e.g. 30"
                          className="h-9"
                        />
                      ) : (
                        <Select
                          value={stage.value || undefined}
                          onValueChange={(val) =>
                            updateCustomStage(stage.id, { value: val })
                          }
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="Select value" />
                          </SelectTrigger>
                          <SelectContent>
                            {(uniqueValuesByColumn[stage.column] || []).map(
                              (val) => (
                                <SelectItem key={val} value={val}>
                                  {val}
                                </SelectItem>
                              ),
                            )}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-rose-500 shrink-0"
                      onClick={() => removeCustomStage(stage.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}

                <Button
                  variant="outline"
                  onClick={addCustomStage}
                  className="w-full border-dashed"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Custom Stage
                </Button>
              </div>
            </div>

            <div className="flex justify-end">
              <Button onClick={applyConfig}>Apply Configuration</Button>
            </div>
          </CardContent>
        )}
      </Card>

      {/* VIEW TOGGLES */}
      <div className="flex gap-2">
        <Button
          variant={fc.viewMode === "attempts" ? "default" : "outline"}
          onClick={() => updateFunnelConfig({ viewMode: "attempts" })}
          size="sm"
        >
          By Attempts
        </Button>
        <Button
          variant={fc.viewMode === "unique" ? "default" : "outline"}
          onClick={() => updateFunnelConfig({ viewMode: "unique" })}
          size="sm"
          disabled={!columnMapping.phone_number}
        >
          By Unique Contacts
        </Button>
      </div>

      {/* VISUAL & TABLE GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* SVG VISUAL */}
        <Card className="p-8 border-border bg-card transition-colors">
          <FunnelVisual stages={stages} maxCount={s1Count} />
        </Card>

        {/* TABLE */}
        <Card className="border-border overflow-hidden bg-card transition-colors">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className="px-4 py-3 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                    Stage
                  </th>
                  <th className="px-4 py-3 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                    Label
                  </th>
                  <th className="px-4 py-3 text-[11px] font-bold text-muted-foreground uppercase tracking-wider text-right">
                    Count
                  </th>
                  <th className="px-4 py-3 text-[11px] font-bold text-muted-foreground uppercase tracking-wider text-right">
                    % of Total
                    <InfoTooltip content="Percentage of contacts remaining relative to the first stage." />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {stages.map((s) => {
                  const pctOfTotal = fmtPct(s.count, s1Count);

                  return (
                    <tr
                      key={s.stage}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        S{s.stage}
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-foreground">
                        {s.label}
                      </td>
                      <td className="px-4 py-3 text-sm font-bold tabular-nums text-right text-foreground">
                        {fmtNum(s.count)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-emerald-500 text-right">
                        {pctOfTotal}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

function FunnelVisual({
  stages,
  maxCount,
}: {
  stages: { label: string; count: number; stage: number }[];
  maxCount: number;
}) {
  if (!stages.length || maxCount === 0) return <div>No data</div>;

  const svgW = 400;
  const stageH = 60;
  const gap = 8;
  const totalH = stages.length * (stageH + gap);

  const minW = 80;
  const maxW = svgW - 40;

  return (
    <svg
      viewBox={`0 0 ${svgW} ${totalH}`}
      className="w-full h-auto drop-shadow-sm"
    >
      <defs>
        <linearGradient id="funnelGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#3b82f6" /> {/* blue-500 */}
          <stop offset="100%" stopColor="#0284c7" /> {/* sky-600 */}
        </linearGradient>
      </defs>

      {stages.map((s, i) => {
        const ratio = s.count / maxCount;
        const w = minW + ratio * (maxW - minW);
        const x = (svgW - w) / 2;
        const y = i * (stageH + gap);
        const opacity = Math.max(0.4, 0.95 - i * 0.08);

        const nextRatio =
          i < stages.length - 1
            ? stages[i + 1].count / maxCount
            : Math.max(0, ratio * 0.8);
        const nextW = minW + nextRatio * (maxW - minW);
        const nextX = (svgW - nextW) / 2;

        const points = `${x},${y} ${x + w},${y} ${nextX + nextW},${y + stageH} ${nextX},${y + stageH}`;

        const conv =
          i > 0 && maxCount > 0
            ? ((s.count / maxCount) * 100).toFixed(1)
            : null;

        return (
          <g key={s.stage}>
            <polygon
              points={points}
              fill="url(#funnelGrad)"
              opacity={opacity}
              rx="4"
            />
            <text
              x={svgW / 2}
              y={y + 24}
              textAnchor="middle"
              className="text-[11px] font-bold fill-white tracking-wide"
              style={{
                fontFamily: "Plus Jakarta Sans",
                filter: "drop-shadow(0px 1px 2px rgba(0,0,0,0.5))",
              }}
            >
              {s.label}
            </text>
            <text
              x={svgW / 2}
              y={y + 42}
              textAnchor="middle"
              className="text-[13px] font-extrabold fill-white font-mono tracking-wider"
              style={{ filter: "drop-shadow(0px 1px 2px rgba(0,0,0,0.5))" }}
            >
              {fmtNum(s.count)}
            </text>

            {conv && (
              <text
                x={svgW - 12}
                y={y - gap / 2 + 4}
                textAnchor="end"
                className="text-[10px] font-bold fill-emerald-500"
                style={{ fontFamily: "Plus Jakarta Sans" }}
              >
                {conv}%
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
