import { lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { DashboardProvider } from "./context/DashboardContext";
import { UploadZone } from "./components/common/UploadZone";
import { QualityBanner } from "./components/common/QualityBanner";
import { FilterBar } from "./components/filters/FilterBar";
import { DashboardSkeleton } from "./components/dashboard/DashboardSkeleton";
import { useDashboard } from "./context/DashboardContext";
import { Toaster } from "@/components/ui/toaster";
import { Zap } from "lucide-react";
import { AppSidebar } from "./components/app-sidebar";
import {
  SidebarProvider,
  SidebarTrigger,
  SidebarInset,
} from "./components/ui/sidebar";
import { ThemeProvider } from "./components/theme-provider";
import { ModeToggle } from "./components/mode-toggle";

const StaticSection = lazy(() =>
  import("./components/dashboard/StaticSection").then((module) => ({
    default: module.StaticSection,
  })),
);
const FunnelSection = lazy(() =>
  import("./components/dashboard/FunnelSection").then((module) => ({
    default: module.FunnelSection,
  })),
);
const DynamicSection = lazy(() =>
  import("./components/dashboard/DynamicSection").then((module) => ({
    default: module.DynamicSection,
  })),
);
const MappingPage = lazy(() =>
  import("./pages/MappingPage").then((module) => ({
    default: module.MappingPage,
  })),
);
const ExportPage = lazy(() =>
  import("./pages/ExportPage").then((module) => ({
    default: module.ExportPage,
  })),
);
const CallLogsPage = lazy(() =>
  import("./pages/CallLogsPage").then((module) => ({
    default: module.CallLogsPage,
  })),
);

function DashboardLayout() {
  const { rawData, isProcessing } = useDashboard();
  const location = useLocation();

  if (rawData.length === 0 && !isProcessing) {
    return null; // Handled in AppRoutes
  }

  // Show FilterBar only on analysis views
  const isAnalysisView = [
    "/static",
    "/funnel",
    "/dynamic",
    "/call-logs",
  ].includes(location.pathname);

  return (
    <SidebarInset className="bg-background transition-colors h-screen flex flex-col overflow-hidden">
      <header className="z-50 flex items-center h-[60px] px-6 bg-background/95 backdrop-blur border-b border-border shrink-0 transition-colors">
        <SidebarTrigger className="-ml-2 mr-2" />
        <div className="flex items-center gap-3 font-extrabold text-base text-foreground mr-auto shrink-0 md:hidden">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
          ORI Voicebot Analytics
        </div>
        <div className="ml-auto flex items-center gap-2">
          <ModeToggle />
        </div>
        {isProcessing && (
          <div className="absolute bottom-0 left-0 h-[2px] bg-primary w-full animate-pulse" />
        )}
      </header>
      <div className="flex flex-col flex-1 overflow-hidden relative">
        <QualityBanner />

        {isAnalysisView && rawData.length > 0 && <FilterBar />}

        <div className="flex-1 bg-muted/20 overflow-y-auto flex flex-col">
          {rawData.length === 0 ? (
            <DashboardSkeleton />
          ) : (
            <Suspense fallback={<DashboardSkeleton />}>
              <Routes>
                <Route path="/static" element={<StaticSection />} />
                <Route path="/funnel" element={<FunnelSection />} />
                <Route path="/dynamic" element={<DynamicSection />} />
                <Route path="/call-logs" element={<CallLogsPage />} />
                <Route path="/mapping" element={<MappingPage />} />
                <Route path="/export" element={<ExportPage />} />
                <Route path="*" element={<Navigate to="/static" replace />} />
              </Routes>
            </Suspense>
          )}
        </div>
      </div>
    </SidebarInset>
  );
}

function UploadScreen() {
  return (
    <div className="min-h-screen w-full bg-background flex flex-col font-sans text-foreground selection:bg-primary/20 transition-colors">
      <header className="absolute top-0 w-full z-50 flex items-center h-[80px] px-8 bg-transparent">
        <div className="flex items-center gap-3 font-extrabold text-xl text-foreground mr-auto shrink-0 tracking-tight">
          <span className="w-3 h-3 rounded-full bg-primary animate-pulse shadow-[0_0_15px_rgba(var(--primary),0.5)]"></span>
          ORI Voicebot Analytics
        </div>
        <div className="ml-auto flex items-center gap-4">
          <ModeToggle />
        </div>
      </header>

      <div className="flex-1 relative overflow-y-auto bg-background">
        {/* Grid pattern background */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
        <div className="absolute inset-0 bg-background/80 [mask-image:radial-gradient(ellipse_at_center,transparent_20%,black)]" />

        <div className="relative z-10 w-full max-w-5xl mx-auto flex flex-col items-center justify-center min-h-full px-8 pt-24 pb-12">
          <div className="text-center mb-12 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-semibold mb-6 border border-primary/20">
              <Zap className="w-4 h-4" />
              Instant Campaign Insights
            </div>
            <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight mb-6 text-foreground">
              Unlock your{" "}
              <span className="bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
                Voicebot
              </span>{" "}
              Potential
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto font-medium">
              Drag and drop your raw campaign export to instantly visualize
              funnels, track call quality, and map dynamic flows.
            </p>
          </div>
          <div className="w-full animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-150 fill-mode-both">
            <UploadZone />
          </div>
          <div className="mt-8 text-sm text-center text-muted-foreground/60 animate-in fade-in duration-1000 delay-300 font-medium">
            v2.6.0
          </div>
        </div>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { rawData, isProcessing } = useDashboard();

  if (rawData.length === 0 && !isProcessing) {
    return <UploadScreen />;
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <div className="min-h-screen w-full bg-background font-sans text-foreground flex flex-col selection:bg-primary/20">
        <DashboardLayout />
        <Toaster />
      </div>
    </SidebarProvider>
  );
}

function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme">
      <DashboardProvider>
        <Router>
          <AppRoutes />
        </Router>
      </DashboardProvider>
    </ThemeProvider>
  );
}

export default App;
