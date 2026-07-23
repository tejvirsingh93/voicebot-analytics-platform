import { useState, useEffect, useMemo, Fragment } from 'react';
import { useDashboard } from '../../context/DashboardContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { countBy, sortedEntries } from '@/utils/dataProcessing';
import { fmtNum, fmtPct, getColors } from '@/utils/formatters';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { DynamicChartConfig, DataRow } from '@/types';
import { X, Table as TableIcon, Activity, Download, Star, AlertTriangle } from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, XAxis, YAxis,
  PieChart, Pie, Cell, LineChart, Line,
  ScatterChart, Scatter, Tooltip as RechartsTooltip
} from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import type { ChartConfig } from '@/components/ui/chart';
import { InfoTooltip } from '@/components/ui/info-tooltip';
import html2canvas from 'html2canvas';

// ─── Constants ──────────────────────────────────────────────────────────────

const AUTO_CHARTS = [
  { col: 'last_reached_stage', metric: 'PERCENTAGE', viz: 'pie', title: 'Last Reached Stage' },
  { col: 'drop_off_point', metric: 'PERCENTAGE', viz: 'pie', title: 'Drop-off Point' },
  { col: 'interest_level', metric: 'PERCENTAGE', viz: 'donut', title: 'Interest Level' },
  { col: 'price_sensitivity', metric: 'PERCENTAGE', viz: 'pie', title: 'Price Sensitivity' },
  { col: 'trust_level', metric: 'PERCENTAGE', viz: 'pie', title: 'Trust Level' },
  { col: 'decision_timeline', metric: 'PERCENTAGE', viz: 'pie', title: 'Decision Timeline' },
  { col: 'order_placed', metric: 'PERCENTAGE', viz: 'donut', title: 'Order Placed' },
  { col: 'address_captured', metric: 'PERCENTAGE', viz: 'pie', title: 'Address Captured' },
  { col: 'callback_needed', metric: 'PERCENTAGE', viz: 'donut', title: 'Callback Needed' },
  { col: 'objection_resolved', metric: 'PERCENTAGE', viz: 'pie', title: 'Objection Resolved' },
  { col: 'closing_line_reached', metric: 'PERCENTAGE', viz: 'pie', title: 'Closing Line Reached' },
];

// ─── Data Type Detection & Viz Suggestions ──────────────────────────────────

type ColumnDataType = 'numeric' | 'categorical';

interface VizOption {
  value: string;
  label: string;
  recommended: boolean;
  warning?: string;
}

function detectColumnType(data: DataRow[], column: string): ColumnDataType {
  const sample = data.slice(0, 200).map(r => r[column]).filter(v => v != null && v !== '');
  if (sample.length === 0) return 'categorical';
  const numericCount = sample.filter(v => !isNaN(parseFloat(String(v)))).length;
  return numericCount / sample.length > 0.8 ? 'numeric' : 'categorical';
}

function getVizOptions(xType: ColumnDataType | null, yType: ColumnDataType | null): VizOption[] {
  // Single-column mode
  if (!yType || !xType) {
    return [
      { value: 'pie', label: 'Pie Chart', recommended: true },
      { value: 'donut', label: 'Donut Chart', recommended: true },
      { value: 'hbar', label: 'Horizontal Bar', recommended: true },
      { value: 'vbar', label: 'Vertical Bar', recommended: true },
      { value: 'line', label: 'Line Chart', recommended: false },
      { value: 'table', label: 'Table', recommended: true },
      { value: 'metric', label: 'Metric Card', recommended: xType === 'numeric' },
    ];
  }

  // Numeric x Numeric
  if (xType === 'numeric' && yType === 'numeric') {
    return [
      { value: 'scatter', label: 'Scatter Plot', recommended: true },
      { value: 'line', label: 'Line Chart', recommended: false },
      { value: 'table', label: 'Table', recommended: true },
      { value: 'vbar', label: 'Vertical Bar', recommended: false, warning: 'Best with categorical X-axis' },
      { value: 'hbar', label: 'Horizontal Bar', recommended: false, warning: 'Best with categorical X-axis' },
    ];
  }

  // Categorical x Categorical
  if (xType === 'categorical' && yType === 'categorical') {
    return [
      { value: 'stacked', label: 'Stacked Bar', recommended: true },
      { value: 'grouped', label: 'Grouped Bar', recommended: true },
      { value: 'heatmap', label: 'Heatmap', recommended: true },
      { value: 'table', label: 'Cross Table', recommended: true },
    ];
  }

  // Categorical x Numeric
  if (xType === 'categorical' && yType === 'numeric') {
    return [
      { value: 'vbar', label: 'Vertical Bar', recommended: true },
      { value: 'hbar', label: 'Horizontal Bar', recommended: true },
      { value: 'line', label: 'Line Chart', recommended: false },
      { value: 'table', label: 'Table', recommended: true },
      { value: 'scatter', label: 'Scatter Plot', recommended: false, warning: 'Best with two numeric columns' },
    ];
  }

  // Numeric x Categorical
  return [
    { value: 'hbar', label: 'Horizontal Bar', recommended: true },
    { value: 'vbar', label: 'Vertical Bar', recommended: true },
    { value: 'table', label: 'Table', recommended: true },
    { value: 'scatter', label: 'Scatter Plot', recommended: false, warning: 'Best with two numeric columns' },
  ];
}

function getDefaultViz(options: VizOption[]): string {
  const rec = options.find(o => o.recommended);
  return rec ? rec.value : options[0]?.value || 'vbar';
}

// ─── Cross-column Data Helpers ──────────────────────────────────────────────

function buildCrossTabMap(data: DataRow[], xCol: string, yCol: string) {
  const map = new Map<string, Map<string, number>>();
  const xSet = new Set<string>();
  const ySet = new Set<string>();

  for (const r of data) {
    const x = String(r[xCol] ?? '').toUpperCase().trim() || 'UNKNOWN';
    const y = String(r[yCol] ?? '').toUpperCase().trim() || 'UNKNOWN';
    xSet.add(x);
    ySet.add(y);
    if (!map.has(x)) map.set(x, new Map());
    const yMap = map.get(x)!;
    yMap.set(y, (yMap.get(y) || 0) + 1);
  }

  return { map, xCategories: [...xSet].sort(), yCategories: [...ySet].sort() };
}

function buildCatNumData(data: DataRow[], catCol: string, numCol: string, metric: string) {
  const groups = new Map<string, number[]>();
  for (const r of data) {
    const cat = String(r[catCol] ?? '').toUpperCase().trim() || 'UNKNOWN';
    const num = parseFloat(String(r[numCol]));
    if (!groups.has(cat)) groups.set(cat, []);
    if (!isNaN(num)) groups.get(cat)!.push(num);
  }

  return [...groups.entries()]
    .map(([name, nums]) => {
      let value = 0;
      if (metric === 'AVERAGE') value = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
      else if (metric === 'SUM') value = nums.reduce((a, b) => a + b, 0);
      else value = nums.length; // COUNT
      return { name, value: parseFloat(value.toFixed(2)) };
    })
    .sort((a, b) => b.value - a.value);
}

// ─── Chart Export ───────────────────────────────────────────────────────────

async function exportChartAsPng(chartId: string, title: string) {
  const el = document.getElementById(`dynamic-chart-${chartId}`);
  if (!el) return;
  try {
    const canvas = await html2canvas(el, {
      backgroundColor: null,
      scale: 2,
      useCORS: true,
    });
    const link = document.createElement('a');
    link.download = `${title.replace(/\s+/g, '_').toLowerCase()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch {
    // Silently fail — export is best-effort
  }
}

// ─── Main Component ─────────────────────────────────────────────────────────

export function DynamicSection() {
  const { allColumns, addDynamicChart, dynamicCharts, filteredData } = useDashboard();

  const [title, setTitle] = useState('');
  const [column, setColumn] = useState('');
  const [yColumn, setYColumn] = useState('');
  const [metric, setMetric] = useState('COUNT');
  const [viz, setViz] = useState('pie');

  const cleanColumns = allColumns.filter(c => !c.startsWith('_'));

  // Detect data types for selected columns
  const xType = column ? detectColumnType(filteredData, column) : null;
  const yType = yColumn ? detectColumnType(filteredData, yColumn) : null;

  // Get viz options based on detected types
  const vizOptions = useMemo(() => getVizOptions(xType, yType), [xType, yType]);

  // Get warning for current viz selection
  const currentVizOption = vizOptions.find(o => o.value === viz);
  const vizWarning = currentVizOption?.warning;
  const vizIsRecommended = currentVizOption?.recommended ?? true;

  // Populate initial auto-charts on mount if empty
  useEffect(() => {
    if (dynamicCharts.length === 0 && allColumns.length > 0) {
      AUTO_CHARTS.forEach(ac => {
        const match = allColumns.find(c => c.toLowerCase() === ac.col.toLowerCase());
        if (match) {
          addDynamicChart({ title: ac.title, column: match, metric: ac.metric, viz: ac.viz, groupBy: '' });
        }
      });
    }
  }, [addDynamicChart, allColumns, dynamicCharts.length]);

  const handleColumnChange = (nextColumn: string) => {
    setColumn(nextColumn);
    const nextXType = detectColumnType(filteredData, nextColumn);
    setViz(getDefaultViz(getVizOptions(nextXType, yType)));
  };

  const handleYColumnChange = (nextYColumn: string) => {
    setYColumn(nextYColumn);
    const nextYType = detectColumnType(filteredData, nextYColumn);
    setViz(getDefaultViz(getVizOptions(xType, nextYType)));
  };

  const handleAddChart = () => {
    if (!column) return;
    const chartTitle = title || (yColumn ? `${column} vs ${yColumn}` : column);
    addDynamicChart({
      title: chartTitle,
      column,
      metric,
      viz,
      groupBy: '',
      yColumn: yColumn || undefined,
    });
    setTitle('');
  };

  const handleClearYColumn = () => {
    setYColumn('');
    setViz(getDefaultViz(getVizOptions(xType, null)));
  };

  return (
    <div className="p-6">
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6 items-start">

        {/* CHART BUILDER */}
        <Card className="sticky top-6 border-border bg-card transition-colors">
          <CardHeader className="p-4 border-b border-border">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <span className="text-primary">⚡</span> Chart Builder
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                Chart Title
                <InfoTooltip content="The title displayed at the top of your custom chart." />
              </label>
              <Input placeholder="My Chart" value={title} onChange={(e) => setTitle(e.target.value)} className="h-9" />
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                X-Axis Column
                <InfoTooltip content="Primary data column. For single-column charts, this is the column to aggregate." />
              </label>
              <Select value={column} onValueChange={handleColumnChange}>
                <SelectTrigger className="h-9"><SelectValue placeholder="Select column..." /></SelectTrigger>
                <SelectContent>
                  {cleanColumns.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              {column && xType && (
                <div className="text-[10px] text-muted-foreground font-mono">
                  Detected: {xType}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                Y-Axis Column
                <span className="text-[9px] font-normal normal-case text-muted-foreground/70">(optional)</span>
                <InfoTooltip content="Add a second column to create cross-column charts like scatter plots, stacked bars, and heatmaps." />
              </label>
              <div className="flex gap-1">
                <Select value={yColumn} onValueChange={handleYColumnChange}>
                  <SelectTrigger className="h-9 flex-1"><SelectValue placeholder="None (single column)" /></SelectTrigger>
                  <SelectContent>
                    {cleanColumns.filter(c => c !== column).map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
                {yColumn && (
                  <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 text-muted-foreground hover:text-rose-500" onClick={handleClearYColumn}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
              {yColumn && yType && (
                <div className="text-[10px] text-muted-foreground font-mono">
                  Detected: {yType}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                Metric Type
                <InfoTooltip content="Select how the data should be aggregated (Count, Percentage, Average, or Sum)." />
              </label>
              <Select value={metric} onValueChange={setMetric}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="COUNT">COUNT</SelectItem>
                  <SelectItem value="PERCENTAGE">PERCENTAGE</SelectItem>
                  <SelectItem value="AVERAGE">AVERAGE</SelectItem>
                  <SelectItem value="SUM">SUM</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                Visualization
                <InfoTooltip content="Choose how the data will be displayed. Recommended options are marked with a star." />
              </label>
              <Select value={viz} onValueChange={setViz}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {vizOptions.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <span className="flex items-center gap-1.5">
                        {opt.recommended && <Star className="h-3 w-3 text-amber-500 fill-amber-500" />}
                        {opt.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!vizIsRecommended && vizWarning && (
                <div className="flex items-center gap-1.5 text-[10px] text-amber-500">
                  <AlertTriangle className="h-3 w-3" />
                  {vizWarning}
                </div>
              )}
            </div>

            <Button className="w-full" onClick={handleAddChart} disabled={!column}>
              + Add Chart
            </Button>
          </CardContent>
        </Card>

        {/* DYNAMIC CANVAS */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {dynamicCharts.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center p-20 text-muted-foreground border-2 border-dashed border-border rounded-lg">
              <div className="text-4xl mb-4">⚡</div>
              <h3 className="text-lg font-bold text-foreground">Build your first chart</h3>
              <p>Use the builder on the left to create custom charts from any column in your data.</p>
            </div>
          ) : (
            dynamicCharts.map(c => <DynamicChartCard key={c.id} config={c} />)
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Chart Card ─────────────────────────────────────────────────────────────

function DynamicChartCard({ config }: { config: DynamicChartConfig }) {
  const { filteredData, removeDynamicChart } = useDashboard();
  const [showData, setShowData] = useState(false);

  const isCrossColumn = !!config.yColumn;

  // Route to cross-column renderer
  if (isCrossColumn) {
    return (
      <CrossColumnChart
        config={config}
        filteredData={filteredData}
        showData={showData}
        setShowData={setShowData}
        onRemove={() => removeDynamicChart(config.id)}
      />
    );
  }

  // ── Single-column rendering (unchanged logic) ──

  const colData = filteredData.map(r => r[config.column]).filter(v => v !== '' && v != null && v !== undefined);

  if (colData.length === 0) {
    return (
      <Card className="border-border overflow-hidden flex flex-col bg-card transition-colors">
        <DynamicCardHeader config={config} onRemove={() => removeDynamicChart(config.id)} />
        <CardContent className="p-10 flex-1 flex flex-col items-center justify-center text-muted-foreground gap-2">
          <div className="text-2xl">📭</div>
          <div className="text-sm">No data for current filters</div>
        </CardContent>
      </Card>
    );
  }

  // Render Metric Card
  if (config.viz === 'metric') {
    const nums = colData.map(v => parseFloat(String(v))).filter(v => !isNaN(v));
    let result = 0;
    if (config.metric === 'AVERAGE') result = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
    else if (config.metric === 'SUM') result = nums.reduce((a, b) => a + b, 0);
    else result = colData.length;

    return (
      <Card id={`dynamic-chart-${config.id}`} className="border-border overflow-hidden flex flex-col bg-card transition-colors">
        <DynamicCardHeader config={config} onRemove={() => removeDynamicChart(config.id)} />
        <CardContent className="p-6 flex-1 flex flex-col items-center justify-center min-h-[160px]">
          <div className="text-4xl font-extrabold text-primary mb-2 tabular-nums">
            {config.metric === 'AVERAGE' ? result.toFixed(2) : fmtNum(Math.round(result))}
          </div>
          <div className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
            {config.metric} of {config.title}
          </div>
        </CardContent>
      </Card>
    );
  }

  const counts = countBy(colData, v => String(v).toUpperCase().trim() || 'UNKNOWN');
  const entries = sortedEntries(counts);
  const total = entries.reduce((s, e) => s + e[1], 0);

  // Render Table
  if (config.viz === 'table') {
    return (
      <Card id={`dynamic-chart-${config.id}`} className="border-border overflow-hidden flex flex-col bg-card transition-colors">
        <DynamicCardHeader config={config} onRemove={() => removeDynamicChart(config.id)} />
        <CardContent className="p-0 flex-1 max-h-[300px] overflow-auto">
          <Table>
            <TableHeader className="bg-muted/50 sticky top-0">
              <TableRow>
                <TableHead className="text-xs text-muted-foreground">{config.column}</TableHead>
                <TableHead className="text-xs text-right text-muted-foreground">Count</TableHead>
                <TableHead className="text-xs text-right text-muted-foreground">%</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map(([label, count]) => (
                <TableRow key={label}>
                  <TableCell className="text-xs font-medium py-2 text-foreground">{label}</TableCell>
                  <TableCell className="text-xs text-right font-mono py-2 text-foreground">{fmtNum(count)}</TableCell>
                  <TableCell className="text-xs text-right font-mono py-2 text-foreground">{fmtPct(count, total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }

  // Render Charts
  const labels = entries.map(e => e[0]);
  const values = config.metric === 'PERCENTAGE'
    ? entries.map(e => parseFloat((e[1] / total * 100).toFixed(1)))
    : entries.map(e => e[1]);

  const chartType = config.viz === 'pie' ? 'pie' : config.viz === 'donut' ? 'doughnut' : config.viz === 'hbar' ? 'hbar' : config.viz === 'vbar' ? 'vbar' : 'line';

  const colors = getColors(labels.length);
  const chartData = labels.map((label, idx) => ({
    name: label,
    value: values[idx],
    fill: colors[idx]
  }));

  const chartConfig: ChartConfig = {};
  labels.forEach((l, i) => { chartConfig[l] = { label: l, color: colors[i] } });

  return (
    <Card id={`dynamic-chart-${config.id}`} className="border-border overflow-hidden flex flex-col bg-card transition-colors">
      <DynamicCardHeader config={config} onRemove={() => removeDynamicChart(config.id)} />
      <CardContent className="p-4 flex-1">
        <div className="h-[200px] w-full">
          <ChartContainer config={chartConfig} className="h-full w-full">
            {chartType === 'hbar' ? (
              <BarChart data={chartData} layout="vertical" margin={{ left: -20, right: 10 }}>
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} fontSize={10} width={80} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="value" radius={4}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            ) : chartType === 'vbar' ? (
              <BarChart data={chartData} margin={{ left: -20, right: 10 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={10} />
                <YAxis tickLine={false} axisLine={false} fontSize={10} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="value" radius={4}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            ) : chartType === 'doughnut' ? (
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                <Pie data={chartData} dataKey="value" nameKey="name" innerRadius="60%" outerRadius="80%" paddingAngle={2}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
              </PieChart>
            ) : chartType === 'pie' ? (
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                <Pie data={chartData} dataKey="value" nameKey="name" outerRadius="80%" paddingAngle={2}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
              </PieChart>
            ) : chartType === 'line' ? (
              <LineChart data={chartData} margin={{ left: -20, right: 10 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={10} />
                <YAxis tickLine={false} axisLine={false} fontSize={10} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line type="monotone" dataKey="value" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} stroke="currentColor" />
              </LineChart>
            ) : <></>}
          </ChartContainer>
        </div>
      </CardContent>
      <div className="border-t border-border p-3 flex justify-center bg-muted/5">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowData(!showData)}
          className="h-8 text-xs font-semibold w-full max-w-[200px] gap-2 shadow-sm transition-all hover:shadow hover:bg-secondary/80 text-secondary-foreground"
        >
          {showData ? (
            <>
              <Activity className="h-3.5 w-3.5" />
              Hide Data
            </>
          ) : (
            <>
              <TableIcon className="h-3.5 w-3.5" />
              Show Data
            </>
          )}
        </Button>
      </div>
      {showData && (
        <div className="max-h-[250px] overflow-auto border-t border-border">
          <Table>
            <TableHeader className="bg-muted/50 sticky top-0">
              <TableRow>
                <TableHead className="text-xs text-muted-foreground">{config.column}</TableHead>
                <TableHead className="text-xs text-right text-muted-foreground">{config.metric === 'PERCENTAGE' ? '%' : 'Count'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map(([l, v], i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs font-medium py-2 text-foreground">{l}</TableCell>
                  <TableCell className="text-xs text-right font-mono py-2 text-foreground">
                    {config.metric === 'PERCENTAGE' ? (v / total * 100).toFixed(1) + '%' : fmtNum(v)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

// ─── Cross-Column Chart ─────────────────────────────────────────────────────

function CrossColumnChart({
  config,
  filteredData,
  showData,
  setShowData,
  onRemove,
}: {
  config: DynamicChartConfig;
  filteredData: DataRow[];
  showData: boolean;
  setShowData: (v: boolean) => void;
  onRemove: () => void;
}) {
  const xCol = config.column;
  const yCol = config.yColumn!;
  const xType = useMemo(() => detectColumnType(filteredData, xCol), [filteredData, xCol]);
  const yType = useMemo(() => detectColumnType(filteredData, yCol), [filteredData, yCol]);

  // Check for empty data
  const hasData = filteredData.some(r => r[xCol] != null && r[xCol] !== '' && r[yCol] != null && r[yCol] !== '');
  if (!hasData) {
    return (
      <Card className="border-border overflow-hidden flex flex-col bg-card transition-colors">
        <DynamicCardHeader config={config} onRemove={onRemove} />
        <CardContent className="p-10 flex-1 flex flex-col items-center justify-center text-muted-foreground gap-2">
          <div className="text-2xl">📭</div>
          <div className="text-sm">No data for current filters</div>
        </CardContent>
      </Card>
    );
  }

  // ── Scatter Plot (numeric x numeric) ──
  if (config.viz === 'scatter') {
    return <ScatterPlotChart config={config} filteredData={filteredData} showData={showData} setShowData={setShowData} onRemove={onRemove} />;
  }

  // ── Stacked / Grouped Bar (categorical x categorical) ──
  if (config.viz === 'stacked' || config.viz === 'grouped') {
    if (xType === 'categorical' && yType === 'categorical') {
      return <StackedGroupedChart config={config} filteredData={filteredData} showData={showData} setShowData={setShowData} onRemove={onRemove} />;
    }
    // Mixed: categorical x numeric
    return <CatNumBarChart config={config} filteredData={filteredData} xType={xType} yType={yType} showData={showData} setShowData={setShowData} onRemove={onRemove} />;
  }

  // ── Heatmap (categorical x categorical) ──
  if (config.viz === 'heatmap') {
    return <HeatmapChart config={config} filteredData={filteredData} showData={showData} setShowData={setShowData} onRemove={onRemove} />;
  }

  // ── Bar / Line (mixed types: categorical x numeric) ──
  if (config.viz === 'vbar' || config.viz === 'hbar' || config.viz === 'line') {
    return <CatNumBarChart config={config} filteredData={filteredData} xType={xType} yType={yType} showData={showData} setShowData={setShowData} onRemove={onRemove} />;
  }

  // ── Cross Table ──
  if (config.viz === 'table') {
    return <CrossTableChart config={config} filteredData={filteredData} showData={showData} setShowData={setShowData} onRemove={onRemove} />;
  }

  // Fallback
  return <CatNumBarChart config={config} filteredData={filteredData} xType={xType} yType={yType} showData={showData} setShowData={setShowData} onRemove={onRemove} />;
}

// ─── Scatter Plot ───────────────────────────────────────────────────────────

function ScatterPlotChart({ config, filteredData, showData, setShowData, onRemove }: CrossChartProps) {
  const xCol = config.column;
  const yCol = config.yColumn!;

  const scatterData = useMemo(() =>
    filteredData
      .map(r => ({ x: parseFloat(String(r[xCol])), y: parseFloat(String(r[yCol])) }))
      .filter(d => !isNaN(d.x) && !isNaN(d.y)),
    [filteredData, xCol, yCol]
  );

  const chartConfig = { scatter: { label: `${xCol} vs ${yCol}`, color: 'var(--color-chart-1)' } };

  return (
    <Card id={`dynamic-chart-${config.id}`} className="border-border overflow-hidden flex flex-col bg-card transition-colors">
      <DynamicCardHeader config={config} onRemove={onRemove} />
      <CardContent className="p-4 flex-1">
        <div className="h-[200px] w-full">
          <ChartContainer config={chartConfig} className="h-full w-full">
            <ScatterChart margin={{ left: -10, right: 10, top: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="x" type="number" tickLine={false} axisLine={false} fontSize={10} name={xCol} />
              <YAxis dataKey="y" type="number" tickLine={false} axisLine={false} fontSize={10} name={yCol} />
              <RechartsTooltip
                cursor={{ strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="bg-popover border border-border rounded-md p-2 text-xs shadow-md">
                      <div className="font-medium text-foreground">{xCol}: <span className="font-mono">{d.x}</span></div>
                      <div className="font-medium text-foreground">{yCol}: <span className="font-mono">{d.y}</span></div>
                    </div>
                  );
                }}
              />
              <Scatter data={scatterData} fill="var(--color-chart-1)" opacity={0.7} />
            </ScatterChart>
          </ChartContainer>
        </div>
      </CardContent>
      <ChartFooter showData={showData} setShowData={setShowData} />
      {showData && (
        <div className="max-h-[250px] overflow-auto border-t border-border">
          <Table>
            <TableHeader className="bg-muted/50 sticky top-0">
              <TableRow>
                <TableHead className="text-xs text-muted-foreground">{xCol}</TableHead>
                <TableHead className="text-xs text-right text-muted-foreground">{yCol}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scatterData.slice(0, 100).map((d, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs font-mono py-2 text-foreground">{d.x}</TableCell>
                  <TableCell className="text-xs text-right font-mono py-2 text-foreground">{d.y}</TableCell>
                </TableRow>
              ))}
              {scatterData.length > 100 && (
                <TableRow>
                  <TableCell colSpan={2} className="text-xs text-center py-2 text-muted-foreground">
                    Showing 100 of {fmtNum(scatterData.length)} points
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

// ─── Stacked / Grouped Bar (cat x cat) ──────────────────────────────────────

function StackedGroupedChart({ config, filteredData, showData, setShowData, onRemove }: CrossChartProps) {
  const xCol = config.column;
  const yCol = config.yColumn!;
  const isStacked = config.viz === 'stacked';

  const { chartData, yCategories, colors, chartConfig } = useMemo(() => {
    const { map, xCategories, yCategories } = buildCrossTabMap(filteredData, xCol, yCol);
    const colors = getColors(yCategories.length);

    const chartData = xCategories.map(x => {
      const entry: Record<string, string | number> = { name: x };
      const yMap = map.get(x)!;
      yCategories.forEach(y => {
        entry[y] = yMap.get(y) || 0;
      });
      return entry;
    });

    const chartConfig: ChartConfig = {};
    yCategories.forEach((y, i) => { chartConfig[y] = { label: y, color: colors[i] } });

    return { chartData, yCategories, colors, chartConfig };
  }, [filteredData, xCol, yCol]);

  return (
    <Card id={`dynamic-chart-${config.id}`} className="border-border overflow-hidden flex flex-col bg-card transition-colors">
      <DynamicCardHeader config={config} onRemove={onRemove} />
      <CardContent className="p-4 flex-1">
        <div className="h-[200px] w-full">
          <ChartContainer config={chartConfig} className="h-full w-full">
            <BarChart data={chartData} margin={{ left: -20, right: 10 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={10} />
              <YAxis tickLine={false} axisLine={false} fontSize={10} />
              <ChartTooltip content={<ChartTooltipContent />} />
              {yCategories.map((cat, i) => (
                <Bar
                  key={cat}
                  dataKey={cat}
                  fill={colors[i]}
                  radius={isStacked ? (i === yCategories.length - 1 ? [4, 4, 0, 0] : 0) : 4}
                  stackId={isStacked ? 'stack' : undefined}
                />
              ))}
            </BarChart>
          </ChartContainer>
        </div>
      </CardContent>
      <ChartFooter showData={showData} setShowData={setShowData} />
      {showData && (
        <CrossTabDataTable xCol={xCol} yCol={yCol} filteredData={filteredData} />
      )}
    </Card>
  );
}

// ─── Categorical x Numeric Bar/Line ─────────────────────────────────────────

function CatNumBarChart({ config, filteredData, xType, showData, setShowData, onRemove }: CrossChartProps & { xType: ColumnDataType; yType: ColumnDataType }) {
  const catCol = xType === 'categorical' ? config.column : config.yColumn!;
  const numCol = xType === 'numeric' ? config.column : config.yColumn!;

  const chartData = useMemo(() =>
    buildCatNumData(filteredData, catCol, numCol, config.metric),
    [filteredData, catCol, numCol, config.metric]
  );

  const colors = getColors(chartData.length);
  const chartConfig: ChartConfig = {};
  chartData.forEach((d, i) => { chartConfig[d.name] = { label: d.name, color: colors[i] } });

  const isHbar = config.viz === 'hbar';
  const isLine = config.viz === 'line';

  return (
    <Card id={`dynamic-chart-${config.id}`} className="border-border overflow-hidden flex flex-col bg-card transition-colors">
      <DynamicCardHeader config={config} onRemove={onRemove} />
      <CardContent className="p-4 flex-1">
        <div className="h-[200px] w-full">
          <ChartContainer config={chartConfig} className="h-full w-full">
            {isLine ? (
              <LineChart data={chartData} margin={{ left: -20, right: 10 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={10} />
                <YAxis tickLine={false} axisLine={false} fontSize={10} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line type="monotone" dataKey="value" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} stroke="var(--color-chart-1)" />
              </LineChart>
            ) : isHbar ? (
              <BarChart data={chartData} layout="vertical" margin={{ left: -20, right: 10 }}>
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} fontSize={10} width={80} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="value" radius={4}>
                  {chartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={colors[index]} />
                  ))}
                </Bar>
              </BarChart>
            ) : (
              <BarChart data={chartData} margin={{ left: -20, right: 10 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={10} />
                <YAxis tickLine={false} axisLine={false} fontSize={10} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="value" radius={4}>
                  {chartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={colors[index]} />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ChartContainer>
        </div>
      </CardContent>
      <ChartFooter showData={showData} setShowData={setShowData} />
      {showData && (
        <div className="max-h-[250px] overflow-auto border-t border-border">
          <Table>
            <TableHeader className="bg-muted/50 sticky top-0">
              <TableRow>
                <TableHead className="text-xs text-muted-foreground">{catCol}</TableHead>
                <TableHead className="text-xs text-right text-muted-foreground">{config.metric} of {numCol}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {chartData.map((d, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs font-medium py-2 text-foreground">{d.name}</TableCell>
                  <TableCell className="text-xs text-right font-mono py-2 text-foreground">{fmtNum(d.value)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

// ─── Heatmap ────────────────────────────────────────────────────────────────

function HeatmapChart({ config, filteredData, showData, setShowData, onRemove }: CrossChartProps) {
  const xCol = config.column;
  const yCol = config.yColumn!;

  const { xCategories, yCategories, crossMap, maxCount } = useMemo(() => {
    const { map, xCategories, yCategories } = buildCrossTabMap(filteredData, xCol, yCol);

    let maxCount = 0;
    xCategories.forEach(x => {
      const yMap = map.get(x)!;
      yCategories.forEach(y => {
        const count = yMap.get(y) || 0;
        if (count > maxCount) maxCount = count;
      });
    });

    return { xCategories, yCategories, crossMap: map, maxCount };
  }, [filteredData, xCol, yCol]);

  const getCell = (x: string, y: string) =>
    crossMap.get(x)?.get(y) ?? 0;

  // Limit display to reasonable grid sizes
  const maxCols = 12;
  const maxRows = 10;
  const displayXCats = xCategories.slice(0, maxCols);
  const displayYCats = yCategories.slice(0, maxRows);
  const isTruncated = xCategories.length > maxCols || yCategories.length > maxRows;

  return (
    <Card id={`dynamic-chart-${config.id}`} className="border-border overflow-hidden flex flex-col bg-card transition-colors col-span-1 md:col-span-2">
      <DynamicCardHeader config={config} onRemove={onRemove} />
      <CardContent className="p-4 flex-1">
        <div className="overflow-auto max-h-[260px]">
          <div className="inline-grid gap-[2px]" style={{ gridTemplateColumns: `80px repeat(${displayXCats.length}, minmax(40px, 1fr))` }}>
            {/* Header row */}
            <div className="text-[9px] font-bold text-muted-foreground p-1" />
            {displayXCats.map(x => (
              <div key={x} className="text-[9px] font-bold text-muted-foreground p-1 text-center truncate" title={x}>
                {x.length > 8 ? x.slice(0, 7) + '...' : x}
              </div>
            ))}
            {/* Data rows */}
            {displayYCats.map(y => (
              <Fragment key={y}>
                <div className="text-[9px] font-bold text-muted-foreground p-1 truncate flex items-center" title={y}>
                  {y.length > 10 ? y.slice(0, 9) + '...' : y}
                </div>
                {displayXCats.map(x => {
                  const count = getCell(x, y);
                  const intensity = maxCount > 0 ? count / maxCount : 0;
                  return (
                    <div
                      key={`${x}-${y}`}
                      className="rounded-sm flex items-center justify-center text-[10px] font-mono min-h-[28px] transition-colors cursor-default"
                      style={{
                        backgroundColor: `hsl(var(--chart-1) / ${0.1 + intensity * 0.85})`,
                        color: intensity > 0.5 ? 'hsl(var(--card))' : 'hsl(var(--foreground))',
                      }}
                      title={`${xCol}: ${x}\n${yCol}: ${y}\nCount: ${count}`}
                    >
                      {count > 0 ? count : ''}
                    </div>
                  );
                })}
              </Fragment>
            ))}
          </div>
          {isTruncated && (
            <div className="text-[10px] text-muted-foreground mt-2 text-center">
              Showing top {Math.min(maxCols, xCategories.length)} x {Math.min(maxRows, yCategories.length)} of {xCategories.length} x {yCategories.length} categories
            </div>
          )}
        </div>
      </CardContent>
      <ChartFooter showData={showData} setShowData={setShowData} />
      {showData && (
        <CrossTabDataTable xCol={xCol} yCol={yCol} filteredData={filteredData} />
      )}
    </Card>
  );
}

// ─── Cross Table ────────────────────────────────────────────────────────────

function CrossTableChart({ config, filteredData, onRemove }: CrossChartProps) {
  const xCol = config.column;
  const yCol = config.yColumn!;

  const { xCategories, yCategories, map } = useMemo(() =>
    buildCrossTabMap(filteredData, xCol, yCol),
    [filteredData, xCol, yCol]
  );

  return (
    <Card id={`dynamic-chart-${config.id}`} className="border-border overflow-hidden flex flex-col bg-card transition-colors col-span-1 md:col-span-2">
      <DynamicCardHeader config={config} onRemove={onRemove} />
      <CardContent className="p-0 flex-1 max-h-[300px] overflow-auto">
        <Table>
          <TableHeader className="bg-muted/50 sticky top-0">
            <TableRow>
              <TableHead className="text-xs text-muted-foreground font-bold">{xCol} \ {yCol}</TableHead>
              {yCategories.map(y => (
                <TableHead key={y} className="text-xs text-right text-muted-foreground">{y}</TableHead>
              ))}
              <TableHead className="text-xs text-right text-muted-foreground font-bold">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {xCategories.map(x => {
              const yMap = map.get(x)!;
              const rowTotal = yCategories.reduce((sum, y) => sum + (yMap.get(y) || 0), 0);
              return (
                <TableRow key={x}>
                  <TableCell className="text-xs font-medium py-2 text-foreground">{x}</TableCell>
                  {yCategories.map(y => (
                    <TableCell key={y} className="text-xs text-right font-mono py-2 text-foreground">
                      {yMap.get(y) || 0}
                    </TableCell>
                  ))}
                  <TableCell className="text-xs text-right font-mono py-2 text-foreground font-bold">{fmtNum(rowTotal)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

// ─── Shared Components ──────────────────────────────────────────────────────

interface CrossChartProps {
  config: DynamicChartConfig;
  filteredData: DataRow[];
  showData: boolean;
  setShowData: (v: boolean) => void;
  onRemove: () => void;
}

function ChartFooter({ showData, setShowData }: { showData: boolean; setShowData: (v: boolean) => void }) {
  return (
    <div className="border-t border-border p-3 flex justify-center bg-muted/5">
      <Button
        variant="secondary"
        size="sm"
        onClick={() => setShowData(!showData)}
        className="h-8 text-xs font-semibold w-full max-w-[200px] gap-2 shadow-sm transition-all hover:shadow hover:bg-secondary/80 text-secondary-foreground"
      >
        {showData ? (
          <>
            <Activity className="h-3.5 w-3.5" />
            Hide Data
          </>
        ) : (
          <>
            <TableIcon className="h-3.5 w-3.5" />
            Show Data
          </>
        )}
      </Button>
    </div>
  );
}

function CrossTabDataTable({ xCol, yCol, filteredData }: { xCol: string; yCol: string; filteredData: DataRow[] }) {
  const { xCategories, yCategories, map } = useMemo(() =>
    buildCrossTabMap(filteredData, xCol, yCol),
    [filteredData, xCol, yCol]
  );

  return (
    <div className="max-h-[250px] overflow-auto border-t border-border">
      <Table>
        <TableHeader className="bg-muted/50 sticky top-0">
          <TableRow>
            <TableHead className="text-xs text-muted-foreground">{xCol}</TableHead>
            <TableHead className="text-xs text-muted-foreground">{yCol}</TableHead>
            <TableHead className="text-xs text-right text-muted-foreground">Count</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {xCategories.flatMap(x => {
            const yMap = map.get(x)!;
            return yCategories
              .filter(y => (yMap.get(y) || 0) > 0)
              .map(y => (
                <TableRow key={`${x}-${y}`}>
                  <TableCell className="text-xs font-medium py-2 text-foreground">{x}</TableCell>
                  <TableCell className="text-xs font-medium py-2 text-foreground">{y}</TableCell>
                  <TableCell className="text-xs text-right font-mono py-2 text-foreground">{fmtNum(yMap.get(y) || 0)}</TableCell>
                </TableRow>
              ));
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function DynamicCardHeader({ config, onRemove }: { config: DynamicChartConfig; onRemove: () => void }) {
  const subtitle = config.yColumn
    ? `${config.column} vs ${config.yColumn} · ${config.metric}`
    : `${config.column} · ${config.metric}`;

  return (
    <CardHeader className="p-3 pb-2 border-b border-border flex flex-row items-center justify-between bg-muted/20">
      <div className="min-w-0 flex-1">
        <CardTitle className="text-sm font-bold text-foreground leading-none truncate">{config.title}</CardTitle>
        <div className="text-[10px] font-mono text-muted-foreground mt-1 truncate">{subtitle}</div>
      </div>
      <div className="flex items-center gap-0.5 shrink-0 ml-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-muted-foreground hover:text-primary"
          onClick={() => exportChartAsPng(config.id, config.title)}
          title="Export as PNG"
        >
          <Download className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-muted-foreground hover:text-rose-500"
          onClick={onRemove}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </CardHeader>
  );
}
