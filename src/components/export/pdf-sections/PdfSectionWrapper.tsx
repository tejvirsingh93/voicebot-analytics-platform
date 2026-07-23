import type { ReactNode } from "react";

interface PdfSectionWrapperProps {
  children: ReactNode;
  pageNumber: number;
  totalPages: number;
}

export function PdfSectionWrapper({
  children,
  pageNumber,
  totalPages,
}: PdfSectionWrapperProps) {
  return (
    <div
      className="p-10 w-[800px] flex flex-col bg-white text-black"
      style={{
        fontFamily: "sans-serif",
        minHeight: "1100px",
      }}
    >
      <style>{`
        .pdf-section * {
          border-color: #e2e8f0;
        }
        .pdf-section,
        .pdf-section * {
          --background: #ffffff;
          --foreground: #000000;
          --card: #ffffff;
          --card-foreground: #000000;
          --primary: #4f46e5;
          --primary-foreground: #ffffff;
          --secondary: #f1f5f9;
          --secondary-foreground: #0f172a;
          --muted: #f8fafc;
          --muted-foreground: #64748b;
          --border: #e2e8f0;
        }
        .recharts-cartesian-axis-tick-value { fill: #64748b !important; }
        .recharts-cartesian-grid-horizontal line,
        .recharts-cartesian-grid-vertical line { stroke: #e2e8f0 !important; }
      `}</style>
      <div className="pdf-section flex-1">{children}</div>
      <div className="mt-auto pt-6 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-400">
        <span>Confidential — intended for the client only.</span>
        <span>
          Page {pageNumber} of {totalPages}
        </span>
      </div>
    </div>
  );
}
