import { PdfSectionWrapper } from "./PdfSectionWrapper";
import { fmtNum, fmtPct } from "@/utils/formatters";
import type { PdfFunnelStage } from "@/hooks/usePdfReportData";

interface PdfFunnelProps {
  funnelStages: PdfFunnelStage[];
  pageNumber: number;
  totalPages: number;
}

export function PdfFunnel({
  funnelStages,
  pageNumber,
  totalPages,
}: PdfFunnelProps) {
  const maxCount = funnelStages.length > 0 ? funnelStages[0].count : 0;

  return (
    <PdfSectionWrapper pageNumber={pageNumber} totalPages={totalPages}>
      <h2 className="text-xl font-semibold mb-5 text-slate-800">
        Funnel Visualization
      </h2>

      {funnelStages.length >= 2 ? (
        <>
          {/* SVG Funnel */}
          <div className="flex justify-center mb-8">
            <FunnelVisual stages={funnelStages} maxCount={maxCount} />
          </div>

          {/* Summary Table */}
          <div className="rounded-lg border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Stage
                  </th>
                  <th className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Label
                  </th>
                  <th className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                    Count
                  </th>
                  <th className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                    % of Total
                  </th>
                  <th className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">
                    Drop-off %
                  </th>
                </tr>
              </thead>
              <tbody>
                {funnelStages.map((s, i) => {
                  const pctOfTotal = fmtPct(s.count, maxCount);
                  const prevCount =
                    i > 0 ? funnelStages[i - 1].count : s.count;
                  const dropOff =
                    i > 0 && prevCount > 0
                      ? (
                          ((prevCount - s.count) / prevCount) *
                          100
                        ).toFixed(1) + "%"
                      : "—";

                  return (
                    <tr
                      key={s.stage}
                      className={i % 2 === 0 ? "bg-white" : "bg-slate-50"}
                    >
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500">
                        S{s.stage}
                      </td>
                      <td className="px-4 py-2.5 text-sm font-semibold text-slate-900">
                        {s.label}
                      </td>
                      <td className="px-4 py-2.5 text-sm font-bold tabular-nums text-right text-slate-900">
                        {fmtNum(s.count)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs font-bold text-emerald-600 text-right">
                        {pctOfTotal}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-right text-slate-500">
                        {dropOff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="text-slate-500 text-sm">(no data)</p>
      )}
    </PdfSectionWrapper>
  );
}

function FunnelVisual({
  stages,
  maxCount,
}: {
  stages: PdfFunnelStage[];
  maxCount: number;
}) {
  if (!stages.length || maxCount === 0) return null;

  const svgW = 500;
  const stageH = 56;
  const gap = 6;
  const totalH = stages.length * (stageH + gap);
  const minW = 100;
  const maxW = svgW - 40;

  return (
    <svg
      viewBox={`0 0 ${svgW} ${totalH}`}
      width={500}
      height={totalH}
    >
      <defs>
        <linearGradient id="pdfFunnelGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#0284c7" />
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
              fill="url(#pdfFunnelGrad)"
              opacity={opacity}
            />
            <text
              x={svgW / 2}
              y={y + 22}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="11"
              fontWeight="bold"
              fontFamily="sans-serif"
            >
              {s.label}
            </text>
            <text
              x={svgW / 2}
              y={y + 40}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="13"
              fontWeight="800"
              fontFamily="monospace"
            >
              {fmtNum(s.count)}
            </text>
            {conv && (
              <text
                x={svgW - 8}
                y={y - gap / 2 + 4}
                textAnchor="end"
                fill="#10b981"
                fontSize="10"
                fontWeight="bold"
                fontFamily="sans-serif"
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
