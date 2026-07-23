import {
  Settings,
  BarChart3,
  Filter,
  Zap,
  Download,
  UploadCloud,
  List,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";

import { useDashboard } from "@/context/DashboardContext";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Menu items.
const items = [
  {
    title: "Static Analysis",
    id: "static",
    path: "/static",
    icon: BarChart3,
  },
  {
    title: "Funnel Analysis",
    id: "funnel",
    path: "/funnel",
    icon: Filter,
  },
  {
    title: "Dynamic Flow",
    id: "dynamic",
    path: "/dynamic",
    icon: Zap,
  },
  {
    title: "Call Logs",
    id: "call-logs",
    path: "/call-logs",
    icon: List,
  },
];

export function AppSidebar() {
  const { rawData, filename, setActiveTab } = useDashboard();
  const navigate = useNavigate();
  const location = useLocation();

  const handleUploadClick = () => {
    window.location.reload();
  };

  const handleNavigation = (path: string, id?: string) => {
    if (id) setActiveTab(id);
    navigate(path);
  };

  return (
    <Sidebar collapsible="icon" className="transition-colors">
      <SidebarHeader className="p-4 flex items-center gap-3 font-extrabold text-base border-b border-border text-foreground transition-colors group-data-[collapsible=icon]:p-2 group-data-[collapsible=icon]:justify-center">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse shrink-0"></span>
          <span className="group-data-[collapsible=icon]:hidden">
            ORI Voicebot Analytics
          </span>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {filename && (
          <div className="px-4 py-3 group-data-[collapsible=icon]:px-2">
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="text-sm font-medium text-muted-foreground bg-muted/50 border border-border rounded-md px-3 py-2 truncate transition-colors cursor-default group-data-[collapsible=icon]:hidden">
                    {filename
                      .replace(/\.[^.]+$/, "")
                      .replace(/_/g, " ")
                      .replace(/-/g, " ")}
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-xs text-xs">
                  {filename}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        )}

        {rawData.length > 0 ? (
          <SidebarGroup>
            <SidebarGroupLabel>Views</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={
                        location.pathname === item.path ||
                        (location.pathname === "/" && item.id === "static")
                      }
                      onClick={() => handleNavigation(item.path, item.id)}
                      tooltip={item.title}
                    >
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : (
          <SidebarGroup className="opacity-50 pointer-events-none">
            <SidebarGroupLabel>
              <Skeleton className="h-4 w-12" />
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {[1, 2, 3].map((i) => (
                  <SidebarMenuItem key={i}>
                    <SidebarMenuButton>
                      <Skeleton className="h-4 w-4 rounded" />
                      <Skeleton className="h-4 w-24" />
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {rawData.length > 0 ? (
          <SidebarGroup>
            <SidebarGroupLabel>Tools</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={location.pathname === "/mapping"}
                    onClick={() => handleNavigation("/mapping")}
                    tooltip="Column Mapping"
                  >
                    <Settings className="w-4 h-4" />
                    <span>Column Mapping</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={location.pathname === "/export"}
                    onClick={() => handleNavigation("/export")}
                    tooltip="Export Report"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export Report</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : (
          <SidebarGroup className="opacity-50 pointer-events-none">
            <SidebarGroupLabel>
              <Skeleton className="h-4 w-12" />
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {[1, 2, 3].map((i) => (
                  <SidebarMenuItem key={i}>
                    <SidebarMenuButton>
                      <Skeleton className="h-4 w-4 rounded" />
                      <Skeleton className="h-4 w-24" />
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-border transition-colors flex flex-col gap-3 group-data-[collapsible=icon]:p-2 group-data-[collapsible=icon]:items-center">
        <div className="text-[10px] text-center text-muted-foreground/50 font-medium group-data-[collapsible=icon]:hidden uppercase tracking-wider">
          v2.6.0
        </div>

        <div className="w-full h-px bg-border/50 group-data-[collapsible=icon]:hidden -my-1.5" />

        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={handleUploadClick}
              variant="outline"
              className="w-full justify-center font-semibold border-primary/50 text-primary hover:bg-primary/10 hover:text-primary transition-colors group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:p-0"
              tooltip="Upload New Data"
            >
              <UploadCloud className="w-4 h-4" />
              <span className="group-data-[collapsible=icon]:hidden ml-2">
                Upload New Data
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
