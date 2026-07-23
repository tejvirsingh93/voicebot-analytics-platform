import { useState, useRef } from "react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { useDashboard } from "@/context/DashboardContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { usePdfReportData } from "@/hooks/usePdfReportData";
import {
  generateComprehensiveExcel,
  EXCEL_SECTION_LABELS,
  type ExcelSectionKey,
} from "@/utils/excelReport";
import { PdfCoverKpis } from "@/components/export/pdf-sections/PdfCoverKpis";
import { PdfDispositionStatus } from "@/components/export/pdf-sections/PdfDispositionStatus";
import { PdfFunnel } from "@/components/export/pdf-sections/PdfFunnel";
import { PdfAdditionalInsights } from "@/components/export/pdf-sections/PdfAdditionalInsights";
import {
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
} from "lucide-react";

type SectionKey = "coverKpis" | "dispositionStatus" | "funnel" | "additionalInsights";

const SECTION_LABELS: Record<SectionKey, string> = {
  coverKpis: "Cover & KPIs",
  dispositionStatus: "Disposition & Status",
  funnel: "Funnel",
  additionalInsights: "Additional Insights",
};

/** CSS variable overrides: oklch values → hex for html2canvas compatibility */
const OKLCH_VAR_OVERRIDES = `
  :root, *, *::before, *::after {
    --background: #faf9f7 !important;
    --foreground: #2d2517 !important;
    --card: #faf9f7 !important;
    --card-foreground: #1a1610 !important;
    --popover: #ffffff !important;
    --popover-foreground: #302a1e !important;
    --primary: #b45309 !important;
    --primary-foreground: #ffffff !important;
    --secondary: #ece6dd !important;
    --secondary-foreground: #5c5345 !important;
    --muted: #eae4db !important;
    --muted-foreground: #8a8275 !important;
    --accent: #ece6dd !important;
    --accent-foreground: #302a1e !important;
    --destructive: #dc2626 !important;
    --destructive-foreground: #ffffff !important;
    --border: #d9d1c6 !important;
    --input: #b3aa9e !important;
    --ring: #b45309 !important;
    --chart-1: #b45309 !important;
    --chart-2: #7c3aed !important;
    --chart-3: #d4c9a8 !important;
    --chart-4: #c4b5d6 !important;
    --chart-5: #c2650a !important;
    --color-chart-1: #b45309 !important;
    --color-chart-2: #7c3aed !important;
    --color-chart-3: #d4c9a8 !important;
    --color-chart-4: #c4b5d6 !important;
    --color-chart-5: #c2650a !important;
    --sidebar: #f0ece7 !important;
    --sidebar-foreground: #453d30 !important;
    --sidebar-primary: #b45309 !important;
    --sidebar-primary-foreground: #faf5f0 !important;
    --sidebar-accent: #ece6dd !important;
    --sidebar-accent-foreground: #3d3530 !important;
    --sidebar-border: #e6e0d8 !important;
    --sidebar-ring: #b8a898 !important;
  }
`;

function scrubOklchInClone(clonedDoc: Document) {
  // 1. Inject hex overrides for all CSS variables BEFORE existing styles
  const overrideStyle = clonedDoc.createElement("style");
  overrideStyle.textContent = OKLCH_VAR_OVERRIDES;
  clonedDoc.head.insertBefore(overrideStyle, clonedDoc.head.firstChild);

  // 2. Remove any inline oklch() from existing <style> tags
  clonedDoc.querySelectorAll("style").forEach((styleEl) => {
    if (styleEl === overrideStyle) return;
    if (styleEl.textContent && styleEl.textContent.includes("oklch")) {
      styleEl.textContent = styleEl.textContent
        .replace(/oklch\([^)]+\)/g, "#cbd5e1");
    }
  });

  // 3. Scrub inline styles and SVG attributes
  const allElements = clonedDoc.querySelectorAll("*");
  allElements.forEach((elem: Element) => {
    if (elem instanceof HTMLElement) {
      if (elem.style.cssText.includes("oklch")) {
        elem.style.cssText = elem.style.cssText
          .replace(/oklch\([^)]+\)/g, "#cbd5e1");
      }
    }
    // SVG elements: scrub fill/stroke attributes
    if (elem instanceof SVGElement) {
      for (const attr of ["fill", "stroke", "stop-color", "flood-color"]) {
        const val = elem.getAttribute(attr);
        if (val && val.includes("oklch")) {
          elem.setAttribute(attr, "#cbd5e1");
        }
      }
    }
  });
}

/** Tailwind classes that rely on oklch CSS variables and break html2canvas */
const OKLCH_CLASSES = [
  "text-muted-foreground", "bg-card", "bg-background", "bg-muted",
  "text-foreground", "text-primary", "border-border",
];
const OKLCH_CLASS_REGEX = new RegExp(
  `\\b(${OKLCH_CLASSES.join("|")}|bg-primary\\/[0-9]+|bg-primary)\\b`,
  "g",
);
/** Only replace color-related CSS vars, not spacing/font/other vars */
const COLOR_VAR_REGEX = /var\(--(?:color-|background|foreground|primary|muted|card|border|accent|destructive|ring|chart-|sidebar)[a-zA-Z0-9-]*\)/g;

function scrubAndCloneForCanvas(sourceEl: HTMLElement): HTMLDivElement {
  const clone = sourceEl.cloneNode(true) as HTMLElement;

  // Strip oklch-dependent Tailwind classes using word-boundary regex
  clone.querySelectorAll("[class]").forEach((el) => {
    el.className = el.className.replace(OKLCH_CLASS_REGEX, "");
  });

  // Scrub oklch values and color CSS vars from inline styles
  clone.querySelectorAll("*").forEach((el) => {
    if (el instanceof HTMLElement && el.style.cssText) {
      el.style.cssText = el.style.cssText
        .replace(/oklch\([^)]+\)/g, "#cbd5e1")
        .replace(COLOR_VAR_REGEX, "#cbd5e1");
    }
    if (el instanceof SVGElement) {
      for (const attr of ["fill", "stroke", "stop-color"]) {
        const val = el.getAttribute(attr);
        if (val && (val.includes("oklch") || val.includes("var("))) {
          el.setAttribute(attr, "#cbd5e1");
        }
      }
    }
  });

  const container = document.createElement("div");
  container.appendChild(clone);
  container.style.cssText = `
    position: absolute;
    top: -9999px;
    left: 0;
    width: 800px;
    background-color: #ffffff;
    color: #000000;
    font-family: sans-serif;
  `;
  return container;
}

export function ExportPage() {
  const { filteredData, allColumns } = useDashboard();
  const { toast } = useToast();
  const reportData = usePdfReportData();

  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingExcel, setIsGeneratingExcel] = useState(false);
  const [pdfProgress, setPdfProgress] = useState({ message: "", pct: 0 });
  const [excelProgress, setExcelProgress] = useState({ message: "", pct: 0 });
  const [companyName, setCompanyName] = useState("");
  const [hourlyChartMode, setHourlyChartMode] = useState<"aggregate" | "timeline">("aggregate");
  const [selectedExcelSections, setSelectedExcelSections] = useState<Record<ExcelSectionKey, boolean>>({
    summary: true,
    disposition: true,
    funnel: true,
    hourly: true,
    botPerformance: true,
    attempts: true,
    customAnalysis: true,
    fullDataset: false,
  });
  const [selectedSections, setSelectedSections] = useState<Record<SectionKey, boolean>>({
    coverKpis: true,
    dispositionStatus: true,
    funnel: true,
    additionalInsights: true,
  });

  const coverRef = useRef<HTMLDivElement>(null);
  const dispositionRef = useRef<HTMLDivElement>(null);
  const funnelRef = useRef<HTMLDivElement>(null);
  const insightsRef = useRef<HTMLDivElement>(null);

  const toggleSection = (key: SectionKey) => {
    setSelectedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleExcelSection = (key: ExcelSectionKey) => {
    setSelectedExcelSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExportComprehensive = async () => {
    setIsGeneratingExcel(true);
    setExcelProgress({ message: "Starting...", pct: 0 });
    try {
      await generateComprehensiveExcel(
        reportData,
        filteredData,
        allColumns,
        companyName,
        {
          sections: selectedExcelSections,
          onProgress: (message, pct) => setExcelProgress({ message, pct }),
        },
      );
      toast({ title: "Comprehensive report generated successfully!" });
    } catch (error) {
      console.error("Excel generation failed:", error);
      toast({ title: "Failed to generate report", variant: "destructive" });
    } finally {
      setIsGeneratingExcel(false);
      setExcelProgress({ message: "", pct: 0 });
    }
  };

  const handleExportPdf = async () => {
    setIsGeneratingPdf(true);
    setPdfProgress({ message: "Preparing...", pct: 0 });

    try {
      const previewContainer = document.getElementById("pdf-render-container");
      if (previewContainer) {
        previewContainer.style.opacity = "1";
        previewContainer.style.zIndex = "-999";
        previewContainer.style.top = "0px";
        previewContainer.style.left = "0px";
        previewContainer.style.position = "absolute";
      }

      await new Promise((resolve) => setTimeout(resolve, 500));

      const sectionRefs: { key: SectionKey; ref: React.RefObject<HTMLDivElement | null> }[] = [
        { key: "coverKpis", ref: coverRef },
        { key: "dispositionStatus", ref: dispositionRef },
        { key: "funnel", ref: funnelRef },
        { key: "additionalInsights", ref: insightsRef },
      ];

      const activeSections = sectionRefs.filter(
        (s) => selectedSections[s.key] && reportData.sectionAvailability[s.key] && s.ref.current,
      );

      if (activeSections.length === 0) {
        toast({ title: "No sections available for PDF.", variant: "destructive" });
        setIsGeneratingPdf(false);
        setPdfProgress({ message: "", pct: 0 });
        return;
      }

      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();

      for (let i = 0; i < activeSections.length; i++) {
        const sectionLabel = SECTION_LABELS[activeSections[i].key];
        setPdfProgress({
          message: `Rendering: ${sectionLabel} (${i + 1}/${activeSections.length})`,
          pct: Math.round(((i + 1) / (activeSections.length + 1)) * 100),
        });
        await new Promise((r) => setTimeout(r, 0));

        const sectionEl = activeSections[i].ref.current;
        if (!sectionEl) continue;

        const container = scrubAndCloneForCanvas(sectionEl);
        document.body.appendChild(container);

        const canvas = await html2canvas(container, {
          scale: 1.5,
          useCORS: true,
          logging: false,
          backgroundColor: "#ffffff",
          onclone: scrubOklchInClone,
        });

        document.body.removeChild(container);

        const imgData = canvas.toDataURL("image/jpeg", 0.85);
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, 0, pdfWidth, pdfHeight);
      }

      setPdfProgress({ message: "Saving...", pct: 95 });
      pdf.save(
        `voicebot_client_report_${new Date().toISOString().split("T")[0]}.pdf`,
      );
      toast({ title: "Client Report PDF generated successfully!" });
    } catch (error) {
      console.error("PDF generation failed:", error instanceof Error ? error.message : error, error instanceof Error ? error.stack : "");
      toast({ title: "Failed to generate PDF", variant: "destructive" });
    } finally {
      const previewContainer = document.getElementById("pdf-render-container");
      if (previewContainer) {
        previewContainer.style.opacity = "0";
        previewContainer.style.zIndex = "-9999";
        previewContainer.style.top = "-20000px";
        previewContainer.style.position = "fixed";
      }
      setIsGeneratingPdf(false);
      setPdfProgress({ message: "", pct: 0 });
    }
  };

  // Count active pages
  const activePageCount = (Object.keys(selectedSections) as SectionKey[]).filter(
    (k) => selectedSections[k] && reportData.sectionAvailability[k],
  ).length;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Download className="w-6 h-6 text-primary" />
          Export Reports
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Download data, summaries, and full reports.
        </p>
      </div>

      {/* ── Shared Company Name ── */}
      <div className="max-w-sm">
        <label className="text-xs font-medium text-muted-foreground block mb-1">
          Company / Client Name (optional — used in Excel & PDF)
        </label>
        <Input
          placeholder="e.g. Acme Corp"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          className="h-8 text-sm"
        />
      </div>

      {/* ── Reports ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Comprehensive Excel Report */}
        <Card className="border-emerald-500/30">
          <CardContent className="pt-5 pb-5 flex flex-col h-full">
            <div className="space-y-4 flex-1">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
                <h3 className="text-sm font-semibold">Comprehensive Excel Report</h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Multi-sheet styled workbook with KPIs, disposition analysis, funnel,
                hourly trends, bot performance, and more.
              </p>

              {/* Section toggles */}
              <div>
                <label className="text-[11px] font-medium text-muted-foreground block mb-1.5">
                  Include Sheets
                </label>
                <div className="rounded-md border border-border/60 divide-y divide-border/40 text-[11px]">
                  {(Object.keys(EXCEL_SECTION_LABELS) as ExcelSectionKey[]).map((key) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-muted/40 transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={selectedExcelSections[key]}
                        onChange={() => toggleExcelSection(key)}
                        className="rounded border-border accent-emerald-500 h-3 w-3"
                      />
                      <span className={selectedExcelSections[key] ? "" : "text-muted-foreground"}>
                        {EXCEL_SECTION_LABELS[key]}
                        {key === "fullDataset" && ` (${filteredData.length.toLocaleString()} rows)`}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Progress bar */}
              {isGeneratingExcel && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">{excelProgress.message}</span>
                    <span className="text-muted-foreground tabular-nums">{excelProgress.pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${excelProgress.pct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <Button
              size="sm"
              onClick={handleExportComprehensive}
              disabled={isGeneratingExcel || filteredData.length === 0}
              className="w-full h-9 text-xs mt-4"
            >
              {isGeneratingExcel ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" />
              )}
              {isGeneratingExcel ? "Generating..." : "Export Excel Workbook"}
            </Button>
          </CardContent>
        </Card>

        {/* Client PDF Report */}
        <Card className="border-primary/30">
          <CardContent className="pt-5 pb-5 flex flex-col h-full">
            <div className="space-y-4 flex-1">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary shrink-0" />
                <h3 className="text-sm font-semibold">Client PDF Report</h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Polished multi-page PDF with charts, funnel, and insights.
                Select which sections to include.
              </p>

              {/* Section Selector */}
              <div>
                <label className="text-[11px] font-medium text-muted-foreground block mb-1.5">
                  Include Sections
                </label>
                <div className="rounded-md border border-border/60 divide-y divide-border/40 text-[11px]">
                  {(Object.keys(SECTION_LABELS) as SectionKey[]).map((key) => {
                    const available = reportData.sectionAvailability[key];
                    return (
                      <label
                        key={key}
                        className={`flex items-center gap-2 px-3 py-1.5 transition-colors ${
                          available
                            ? "cursor-pointer hover:bg-muted/40"
                            : "opacity-40 cursor-not-allowed"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedSections[key] && available}
                          onChange={() => toggleSection(key)}
                          disabled={!available}
                          className="rounded border-border accent-primary h-3 w-3"
                        />
                        <span>{SECTION_LABELS[key]}</span>
                        {!available && (
                          <span className="text-[9px] text-muted-foreground ml-auto">(no data)</span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Hourly Chart Mode */}
              {reportData.hourlyChartData.aggregate.length > 0 && selectedSections.coverKpis && (
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1.5">
                    Hourly Chart Mode
                  </label>
                  <div className="flex gap-0.5 p-0.5 rounded-md bg-muted">
                    {(["aggregate", "timeline"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setHourlyChartMode(mode)}
                        className={`flex-1 text-[11px] font-medium py-1 rounded transition-colors ${
                          hourlyChartMode === mode
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {mode === "aggregate" ? "Aggregate" : "Timeline"}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {hourlyChartMode === "aggregate"
                      ? "Grouped by hour across all dates"
                      : "Chronological by date & hour"}
                  </p>
                </div>
              )}

              {/* Progress bar */}
              {isGeneratingPdf && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">{pdfProgress.message}</span>
                    <span className="text-muted-foreground tabular-nums">{pdfProgress.pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${pdfProgress.pct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <Button
              size="sm"
              onClick={handleExportPdf}
              disabled={isGeneratingPdf || activePageCount === 0}
              className="w-full h-9 text-xs mt-4"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <FileText className="w-3.5 h-3.5 mr-1.5" />
              )}
              {isGeneratingPdf
                ? "Generating..."
                : `Generate PDF Report (${activePageCount} page${activePageCount !== 1 ? "s" : ""})`}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Hidden container for PDF rendering */}
      <div
        id="pdf-render-container"
        className="fixed opacity-0 pointer-events-none w-[800px] overflow-hidden bg-white text-black"
        style={{ zIndex: -9999, top: "-20000px" }}
      >
        {selectedSections.coverKpis && reportData.sectionAvailability.coverKpis && (
          <div ref={coverRef}>
            <PdfCoverKpis
              kpis={reportData.kpis}
              bestTimes={reportData.bestTimes}
              hourlyChartData={reportData.hourlyChartData}
              hourlyChartMode={hourlyChartMode}
              activeFiltersSummary={reportData.activeFiltersSummary}
              companyName={companyName}
              pageNumber={1}
              totalPages={activePageCount}
            />
          </div>
        )}
        {selectedSections.dispositionStatus && reportData.sectionAvailability.dispositionStatus && (
          <div ref={dispositionRef}>
            <PdfDispositionStatus
              dispositionData={reportData.dispositionData}
              callStatusData={reportData.callStatusData}
              hangupByData={reportData.hangupByData}
              pageNumber={
                1 +
                (selectedSections.coverKpis && reportData.sectionAvailability.coverKpis ? 1 : 0)
              }
              totalPages={activePageCount}
            />
          </div>
        )}
        {selectedSections.funnel && reportData.sectionAvailability.funnel && (
          <div ref={funnelRef}>
            <PdfFunnel
              funnelStages={reportData.funnelStages}
              pageNumber={
                1 +
                (selectedSections.coverKpis && reportData.sectionAvailability.coverKpis ? 1 : 0) +
                (selectedSections.dispositionStatus && reportData.sectionAvailability.dispositionStatus ? 1 : 0)
              }
              totalPages={activePageCount}
            />
          </div>
        )}
        {selectedSections.additionalInsights && reportData.sectionAvailability.additionalInsights && (
          <div ref={insightsRef}>
            <PdfAdditionalInsights
              botStats={reportData.botStats}
              attemptsData={reportData.attemptsData}
              dynamicChartData={reportData.dynamicChartData}
              pageNumber={activePageCount}
              totalPages={activePageCount}
            />
          </div>
        )}
      </div>
    </div>
  );
}
