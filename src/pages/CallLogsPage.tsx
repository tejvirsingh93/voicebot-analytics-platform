import { useState, useMemo } from "react";
import { useDashboard } from "@/context/DashboardContext";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Play,
  Pause,
  List,
  Search,
  ChevronLeft,
  ChevronRight,
  Filter,
  ExternalLink,
  Eye,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function CallLogsPage() {
  const { filteredData, columnMapping } = useDashboard();
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [connectedOnly, setConnectedOnly] = useState(true);

  const pageSize = 50;

  // Filter based on search term and connected status
  const displayData = useMemo(() => {
    let data = filteredData;

    if (connectedOnly) {
      data = data.filter((row) => {
        const status = String(
          row[columnMapping.call_status || ""] || "",
        ).toLowerCase();
        const duration = parseFloat(
          row[columnMapping.duration_sec || ""] || "0",
        );
        // Simple heuristic for "connected"
        return (
          status.includes("connect") ||
          status.includes("answer") ||
          (!isNaN(duration) && duration > 0)
        );
      });
    }

    if (searchTerm.trim()) {
      const lowerSearch = searchTerm.toLowerCase();
      data = data.filter((row) => {
        const phone = row[columnMapping.phone_number || ""] || "";
        const agent = row[columnMapping.agent_name || ""] || "";
        const status = row[columnMapping.call_status || ""] || "";
        const disp = row._disposition_normalized || "";

        return (
          String(phone).toLowerCase().includes(lowerSearch) ||
          String(agent).toLowerCase().includes(lowerSearch) ||
          String(status).toLowerCase().includes(lowerSearch) ||
          String(disp).toLowerCase().includes(lowerSearch)
        );
      });
    }

    return data;
  }, [filteredData, searchTerm, columnMapping, connectedOnly]);

  const totalPages = Math.ceil(displayData.length / pageSize);
  const paginatedData = displayData.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const handlePlayToggle = (url: string) => {
    if (!url) return;
    if (playingUrl === url) {
      setPlayingUrl(null);
    } else {
      setPlayingUrl(url);
    }
  };

  const recordingCol = columnMapping.recording_url;

  return (
    <div className="flex-1 flex flex-col overflow-hidden w-full bg-background">
      <div className="p-6 pb-0 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-extrabold flex items-center gap-3 text-foreground tracking-tight">
              <List className="w-8 h-8 text-primary" />
              Call Logs
            </h1>
            <p className="text-muted-foreground mt-2 font-medium">
              View individual call records and listen to recordings. Apply
              global filters to narrow down the list.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant={connectedOnly ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setConnectedOnly(!connectedOnly);
                setCurrentPage(1);
              }}
              className="h-10 px-4 font-bold"
            >
              <Filter className="w-4 h-4 mr-2" />
              Connected Only
            </Button>
            <div className="relative w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search phone, agent, status..."
                className="pl-9 h-10 font-medium"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
            <Badge
              variant="secondary"
              className="h-10 px-4 text-sm font-bold bg-muted/50"
            >
              {displayData.length.toLocaleString()} Calls
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6 pt-0">
        <div className="border border-border rounded-xl bg-card shadow-sm overflow-hidden flex flex-col min-h-full">
          <div className="overflow-x-auto flex-1">
            <Table>
              <TableHeader className="bg-muted/50 sticky top-0 z-10">
                <TableRow>
                  <TableHead className="font-bold whitespace-nowrap">
                    Phone Number
                  </TableHead>
                  <TableHead className="font-bold whitespace-nowrap">
                    Date
                  </TableHead>
                  <TableHead className="font-bold whitespace-nowrap">
                    Status
                  </TableHead>
                  <TableHead className="font-bold whitespace-nowrap">
                    Disposition
                  </TableHead>
                  <TableHead className="font-bold whitespace-nowrap text-right">
                    Duration (s)
                  </TableHead>
                  <TableHead className="font-bold whitespace-nowrap">
                    Agent
                  </TableHead>
                  <TableHead className="font-bold whitespace-nowrap text-right pr-6">
                    Recording
                  </TableHead>
                  <TableHead className="font-bold whitespace-nowrap text-center w-16">
                    Details
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedData.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="h-32 text-center text-muted-foreground font-medium"
                    >
                      No calls found matching the current filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedData.map((row, i) => {
                    const phone = row[columnMapping.phone_number || ""] || "—";
                    const date = row._date_parsed
                      ? new Date(row._date_parsed).toLocaleString()
                      : row[columnMapping.creation_date || ""] || "—";
                    const status = row[columnMapping.call_status || ""] || "—";
                    const disp = row._disposition_normalized || "—";
                    const duration =
                      row[columnMapping.duration_sec || ""] || "0";
                    const agent = row[columnMapping.agent_name || ""] || "—";
                    const recordingUrl = recordingCol
                      ? row[recordingCol]
                      : null;

                    const isPlaying = playingUrl === recordingUrl;

                    return (
                      <TableRow
                        key={i}
                        className={`hover:bg-muted/30 transition-colors ${isPlaying ? "bg-muted/30" : ""}`}
                      >
                        <TableCell className="font-mono text-sm font-medium">
                          {phone}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                          {date}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="font-semibold text-xs capitalize bg-background"
                          >
                            {status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span
                            className="text-sm font-bold truncate max-w-[200px] block"
                            title={disp}
                          >
                            {disp}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {duration}
                        </TableCell>
                        <TableCell
                          className="text-sm font-medium truncate max-w-[150px]"
                          title={agent}
                        >
                          {agent}
                        </TableCell>
                        <TableCell className="text-right">
                          {recordingUrl &&
                          typeof recordingUrl === "string" &&
                          recordingUrl.trim() !== "" ? (
                            <div className="flex items-center justify-end gap-1.5 pr-2">
                              <Button
                                variant={isPlaying ? "default" : "secondary"}
                                size="sm"
                                className={`h-8 w-8 p-0 rounded-full shrink-0 transition-all ${isPlaying ? "bg-primary text-primary-foreground shadow-md scale-110" : "hover:bg-primary/20 hover:text-primary"}`}
                                onClick={() => handlePlayToggle(recordingUrl)}
                                title="Play Recording"
                              >
                                {isPlaying ? (
                                  <Pause className="w-4 h-4" />
                                ) : (
                                  <Play className="w-4 h-4 ml-0.5" />
                                )}
                              </Button>
                              <a
                                href={recordingUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-full hover:bg-muted"
                                title="Open in new tab"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                              {isPlaying && (
                                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-card/95 backdrop-blur-xl shadow-[0_0_40px_-10px_rgba(0,0,0,0.5)] border-2 border-primary/40 ring-4 ring-primary/10 p-4 rounded-2xl flex items-center gap-6 animate-in slide-in-from-bottom-8 fade-in duration-300">
                                  <div className="flex flex-col border-r border-border pr-6">
                                    <span className="text-sm font-bold truncate max-w-[200px]">
                                      {phone}
                                    </span>
                                    <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                                      {agent}
                                    </span>
                                  </div>
                                  <audio
                                    src={recordingUrl}
                                    autoPlay
                                    controls
                                    className="h-12 w-[400px] outline-none"
                                    onEnded={() => setPlayingUrl(null)}
                                    onError={() => {
                                      setPlayingUrl(null);
                                      alert("Could not play this audio file.");
                                    }}
                                  />
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-full ml-2 hover:bg-destructive/10 hover:text-destructive"
                                    onClick={() => setPlayingUrl(null)}
                                  >
                                    <span className="sr-only">
                                      Close player
                                    </span>
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      width="24"
                                      height="24"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      className="lucide lucide-x w-4 h-4"
                                    >
                                      <path d="M18 6 6 18" />
                                      <path d="m6 6 12 12" />
                                    </svg>
                                  </Button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground/50 font-medium pr-4">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-center w-16">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 hover:bg-muted text-muted-foreground hover:text-foreground"
                                title="View Details"
                              >
                                <Eye className="w-4 h-4" />
                                <span className="sr-only">View details</span>
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-3xl max-h-[80vh] flex flex-col gap-0 p-0 overflow-hidden">
                              <DialogHeader className="p-6 pb-4 border-b border-border bg-muted/20 shrink-0">
                                <DialogTitle className="flex items-center gap-2 text-xl">
                                  Call Details
                                  <Badge variant="outline" className="ml-2 font-mono text-xs font-normal">
                                    {phone}
                                  </Badge>
                                </DialogTitle>
                              </DialogHeader>
                              <div className="flex-1 overflow-y-auto p-6 bg-background">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                                  {Object.entries(row)
                                    .filter(([key]) => !key.startsWith("_"))
                                    .map(([key, value]) => (
                                      <div key={key} className="flex flex-col gap-1 pb-4 border-b border-border/50 md:last:border-b-0 md:[&:nth-last-child(2)]:border-b-0">
                                        <span className="text-sm font-semibold text-muted-foreground">
                                          {key.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
                                        </span>
                                        <span className="text-sm break-words whitespace-pre-wrap font-medium">
                                          {value !== null && value !== undefined && value !== "" 
                                            ? String(value) 
                                            : <span className="text-muted-foreground/50 italic">Empty</span>}
                                        </span>
                                      </div>
                                    ))}
                                </div>
                              </div>
                            </DialogContent>
                          </Dialog>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/20 shrink-0">
              <div className="text-sm text-muted-foreground font-medium">
                Page {currentPage} of {totalPages}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="font-semibold h-8"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="font-semibold h-8"
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
