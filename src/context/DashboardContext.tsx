import { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { DataRow, ColumnMapping, DashboardFilters, FunnelConfig, DynamicChartConfig } from '../types';
import { autoMapColumns } from '../utils/dataProcessing';

interface DashboardState {
  filename: string | null;
  rawData: DataRow[];
  filteredData: DataRow[];
  allColumns: string[];
  columnMapping: ColumnMapping;
  filters: DashboardFilters;
  funnelConfig: FunnelConfig;
  dynamicCharts: DynamicChartConfig[];
  isProcessing: boolean;
  
  // Derived / Computed state
  uniqueDispositions: string[];
  uniqueStatuses: string[];
  uniqueAgents: string[];
  uniqueHangupBy: string[];
  uniqueBotPhones: string[];
  uniqueCallAttempts: string[];
  uniqueCustomFilterValues: string[];
  
  // UI state
  activeTab: string;
  setActiveTab: (tab: string) => void;
  
  // Actions
  loadData: (filename: string, data: DataRow[]) => void;
  updateMapping: (mapping: ColumnMapping) => void;
  updateFilters: (filters: Partial<DashboardFilters>) => void;
  resetFilters: () => void;
  updateFunnelConfig: (config: Partial<FunnelConfig>) => void;
  addDynamicChart: (config: Omit<DynamicChartConfig, 'id'>) => void;
  removeDynamicChart: (id: string) => void;
}

const defaultFilters: DashboardFilters = {
  datePreset: 'all',
  dateFrom: null,
  dateTo: null,
  dispositions: null,
  callStatuses: null,
  agents: null,
  durationPreset: '0',
  durationMin: 0,
  hangupBy: null,
  botPhones: null,
  callAttempts: null,
  phoneNumber: '',
  customFilterColumn: null,
  customFilterValues: null,
};

const defaultFunnelConfig: FunnelConfig = {
  stage3: 15,
  stage4: 60,
  expConvDispositions: [],
  actualConv: null,
  viewMode: 'attempts',
  customStages: [],
};

export const DashboardContext = createContext<DashboardState | undefined>(undefined);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [filename, setFilename] = useState<string | null>(null);
  const [rawData, setRawData] = useState<DataRow[]>([]);
  const [filteredData, setFilteredData] = useState<DataRow[]>([]);
  const [allColumns, setAllColumns] = useState<string[]>([]);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>({});
  const [filters, setFilters] = useState<DashboardFilters>(defaultFilters);
  const [funnelConfig, setFunnelConfig] = useState<FunnelConfig>(defaultFunnelConfig);
  const [dynamicCharts, setDynamicCharts] = useState<DynamicChartConfig[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState('static');

  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    workerRef.current = new Worker(new URL('../workers/dataWorker.ts', import.meta.url), { type: 'module' });
    
    workerRef.current.onmessage = (e) => {
      const { type, payload } = e.data;
      if (type === 'NORMALIZE_SUCCESS') {
        setRawData(payload);
        setIsProcessing(false);
      } else if (type === 'FILTER_SUCCESS') {
        setFilteredData(payload);
        setIsProcessing(false);
      }
    };

    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  // Compute unique values based on mapping
  const uniqueDispositions = useMemo(() => {
    return Array.from(new Set(rawData.map(r => r._disposition_normalized || 'UNKNOWN'))).sort();
  }, [rawData]);

  const uniqueStatuses = useMemo(() => {
    const statusCol = columnMapping.call_status;
    return statusCol ? Array.from(new Set(rawData.map(r => String(r[statusCol] || '').trim() || 'Unknown'))).sort() : [];
  }, [rawData, columnMapping.call_status]);

  const uniqueAgents = useMemo(() => {
    const agentCol = columnMapping.agent_name;
    return agentCol ? Array.from(new Set(rawData.map(r => String(r[agentCol] || '').trim() || 'Unknown'))).sort() : [];
  }, [rawData, columnMapping.agent_name]);

  const uniqueCallAttempts = useMemo(() => {
    const attemptsCol = columnMapping.call_attempts;
    return attemptsCol ? Array.from(new Set(rawData.map(r => String(r[attemptsCol] || '').trim() || 'Unknown'))).sort() : [];
  }, [rawData, columnMapping.call_attempts]);

  const uniqueCustomFilterValues = useMemo(() => {
    const col = filters.customFilterColumn;
    if (!col) return [];
    return Array.from(new Set(rawData.map(r => String(r[col] || '').trim() || 'Unknown'))).sort();
  }, [rawData, filters.customFilterColumn]);

  const uniqueHangupBy = useMemo(() => {
    const hangupCol = columnMapping.call_hangup_by;
    return hangupCol ? Array.from(new Set(rawData.map(r => String(r[hangupCol] || '').trim() || 'Unknown'))).sort() : [];
  }, [rawData, columnMapping.call_hangup_by]);

  const uniqueBotPhones = useMemo(() => {
    const botPhoneCol = columnMapping.bot_phone;
    return botPhoneCol ? Array.from(new Set(rawData.map(r => String(r[botPhoneCol] || '').trim() || 'Unknown'))).sort() : [];
  }, [rawData, columnMapping.bot_phone]);

  // Apply filters automatically using Web Worker
  useEffect(() => {
    if (rawData.length === 0 || !workerRef.current) {
      return;
    }
    workerRef.current.postMessage({
      type: 'FILTER',
      payload: {
        rawData,
        filters,
        mapping: columnMapping,
        uniqueDispositions,
        uniqueStatuses,
        uniqueAgents,
        uniqueHangupBy,
        uniqueBotPhones,
        uniqueCallAttempts,
        uniqueCustomFilterValues
      }
    });
  }, [rawData, filters, columnMapping, uniqueDispositions, uniqueStatuses, uniqueAgents, uniqueHangupBy, uniqueBotPhones, uniqueCallAttempts, uniqueCustomFilterValues]);

  const loadData = (newFilename: string, parsedData: DataRow[]) => {
    setFilename(newFilename);
    setFilteredData([]);
    const cols = parsedData.length > 0 ? Object.keys(parsedData[0]) : [];
    setAllColumns(cols);
    
    const mapping = autoMapColumns(cols);
    setColumnMapping(mapping);
    
    setIsProcessing(true);
    workerRef.current?.postMessage({
      type: 'NORMALIZE',
      payload: { data: parsedData, mapping }
    });
    
    setFilters(defaultFilters); // Reset filters on new file
    setFunnelConfig(defaultFunnelConfig); // Reset funnel on new file
  };

  const updateMapping = (newMapping: ColumnMapping) => {
    setColumnMapping(newMapping);
    setIsProcessing(true);
    workerRef.current?.postMessage({
      type: 'NORMALIZE',
      payload: { data: rawData, mapping: newMapping }
    });
  };

  const updateFilters = (newFilters: Partial<DashboardFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  const resetFilters = () => {
    setFilters(defaultFilters);
  };

  const updateFunnelConfig = (newConfig: Partial<FunnelConfig>) => {
    setFunnelConfig(prev => ({ ...prev, ...newConfig }));
  };

  const addDynamicChart = useCallback((config: Omit<DynamicChartConfig, 'id'>) => {
    const newChart: DynamicChartConfig = {
      ...config,
      id: `chart_${Date.now()}`
    };
    setDynamicCharts(prev => [...prev, newChart]);
  }, []);

  const removeDynamicChart = (id: string) => {
    setDynamicCharts(prev => prev.filter(c => c.id !== id));
  };

  return (
    <DashboardContext.Provider value={{
      filename,
      rawData,
      filteredData,
      allColumns,
      columnMapping,
      filters,
      funnelConfig,
      dynamicCharts,
      isProcessing,
      activeTab,
      setActiveTab,
      uniqueDispositions,
      uniqueStatuses,
      uniqueAgents,
      uniqueHangupBy,
      uniqueBotPhones,
      uniqueCallAttempts,
      uniqueCustomFilterValues,
      loadData,
      updateMapping,
      updateFilters,
      resetFilters,
      updateFunnelConfig,
      addDynamicChart,
      removeDynamicChart
    }}>
      {children}
    </DashboardContext.Provider>
  );
}

export const useDashboard = () => {
  const context = useContext(DashboardContext);
  if (context === undefined) {
    throw new Error('useDashboard must be used within a DashboardProvider');
  }
  return context;
};
