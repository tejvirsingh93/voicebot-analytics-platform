export interface DataRow {
  // Spreadsheet imports are intentionally schema-less until users map columns.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
  _disposition_normalized?: string;
  _date_parsed?: Date | null;
}

export interface ColumnMapping {
  phone_number?: string;
  creation_date?: string;
  call_start_time?: string;
  call_end_time?: string;
  duration_sec?: string;
  disposition?: string;
  sub_disposition?: string;
  call_status?: string;
  call_hangup_by?: string;
  agent_name?: string;
  bot_phone?: string;
  call_attempts?: string;
  minutes_deducted?: string;
  recording_url?: string;
  [key: string]: string | undefined;
}

export interface DashboardFilters {
  datePreset: string;
  dateFrom: string | null;
  dateTo: string | null;
  dispositions: string[] | null;
  callStatuses: string[] | null;
  agents: string[] | null;
  durationPreset: string;
  durationMin: number;
  
  // Advanced filters
  hangupBy: string[] | null;
  botPhones: string[] | null;
  callAttempts: string[] | null;
  phoneNumber: string;
  customFilterColumn: string | null;
  customFilterValues: string[] | null;
}

export interface CustomStage {
  id: string;
  name: string;
  column: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than';
  value: string;
}

export interface FunnelConfig {
  stage3: number | null;
  stage4: number | null;
  expConvDispositions: string[];
  actualConv: number | null;
  viewMode: 'attempts' | 'unique';
  customStages: CustomStage[];
}

export interface DynamicChartConfig {
  id: string;
  title: string;
  column: string;
  metric: string;
  viz: string;
  groupBy: string;
  yColumn?: string;
}
