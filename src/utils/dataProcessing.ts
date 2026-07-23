import type { DataRow, ColumnMapping, DashboardFilters } from '../types';

export const CONCEPT_VARIANTS: Record<string, string[]> = {
  phone_number: ['phone_number','Phone Number','contact_number','Mobile','key','phone','mobile_number','contact'],
  creation_date: ['Creation Date','inserted_date','Date','call_date','creation_date','date','CallDate'],
  call_start_time: ['Call Start Time','start_time','call_start_time','StartTime','Calling_triggered_time', 'call_triggered_time', 'triggered_time'],
  call_end_time: ['Call End Time','Call Hungup time','end_time','call_end_time','EndTime'],
  duration_sec: ['Duration (in Sec)','Call duration','duration','call_duration','duration_sec','DurationSec'],
  disposition: ['disposition','Disposition','STS','call_disposition'],
  sub_disposition: ['sub_disposition','Sub Disposition','Disposition_VO2','sub_disp'],
  call_status: ['Call Status','STS','status','call_status','CallStatus'],
  call_hangup_by: ['Call Hangup By','hungup_by','hangup_by','call_hangup_by','HangupBy'],
  agent_name: ['Agent Name','agent_name','campaign Name','campaign_name','Campaign','agent','CampaignName'],
  bot_phone: ['Bot Phone Number','source_phone','bot_number','bot_phone','BotPhone'],
  call_attempts: ['Call Attempts','attempt_number','attempts','call_attempts'],
  minutes_deducted: ['Minutes Deducted','minutes_used','minutes_deducted'],
  recording_url: ['Recording URL','Call URL','recording','recording_url','RecordingURL'],
};

const NULL_DISPOSITIONS_LOWER = new Set([
  '','none','nan','undefined','default','not_determined',
  '[primary_disposition_key]','[failed_to_determine]',
  'no_disposition_yet','no_disposition','null','n/a'
]);

export function normalizePhoneNumber(val: unknown): string {
  if (val == null) return '';
  const s = String(val).trim();
  // Strip a leading '+' and any whitespace
  return s.replace(/^\+/, '').replace(/\s+/g, '');
}

export function autoMapColumns(columns: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  for (const [concept, variants] of Object.entries(CONCEPT_VARIANTS)) {
    for (const variant of variants) {
      const found = columns.find(c => c.toLowerCase() === variant.toLowerCase());
      if (found) {
        mapping[concept] = found;
        break;
      }
    }
  }
  return mapping;
}

export function parseDate(val: unknown): Date | null {
  if (val == null || val === '') return null;
  if (val instanceof Date) {
    if (!isNaN(val.getTime())) return val;
    return null;
  }
  
  const s = String(val).trim();
  if (!s) return null;

  // Try standard Date parsing first (handles ISO strings and many standard formats)
  let d = new Date(s);
  if (!isNaN(d.getTime())) return d;
  
  // Try DD/MM/YYYY or MM/DD/YYYY (with optional time HH:MM:SS or HH:MM)
  const parts = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (parts) {
    const a = parseInt(parts[1], 10);
    const b = parseInt(parts[2], 10);
    const year = parseInt(parts[3], 10);
    const hours = parts[4] ? parseInt(parts[4], 10) : 0;
    const minutes = parts[5] ? parseInt(parts[5], 10) : 0;
    const seconds = parts[6] ? parseInt(parts[6], 10) : 0;

    // If first number > 12, it must be a day (DD/MM/YYYY)
    if (a > 12 && b >= 1 && b <= 12) {
      d = new Date(year, b - 1, a, hours, minutes, seconds);
      if (!isNaN(d.getTime())) return d;
    }
    // If second number > 12, it must be a day (MM/DD/YYYY)
    if (b > 12 && a >= 1 && a <= 12) {
      d = new Date(year, a - 1, b, hours, minutes, seconds);
      if (!isNaN(d.getTime())) return d;
    }
    // Ambiguous (both <= 12): default to DD/MM/YYYY (more common in Indian locale)
    if (a >= 1 && a <= 31 && b >= 1 && b <= 12) {
      d = new Date(year, b - 1, a, hours, minutes, seconds);
      if (!isNaN(d.getTime())) return d;
    }
  }

  // Handle Excel serial numbers (number of days since Jan 1, 1900)
  const excelNum = Number(val);
  if (!isNaN(excelNum) && excelNum > 20000 && excelNum < 100000) {
      // Excel epoch is Jan 1, 1900, but there's a 1900 leap year bug, so offset is 25569 for dates after March 1, 1900
      const jsDate = new Date((excelNum - 25569) * 86400 * 1000);
      
      // Need to adjust for timezone because Excel serial dates don't have timezones
      const tzOffset = jsDate.getTimezoneOffset() * 60000;
      d = new Date(jsDate.getTime() + tzOffset);
      
      if (!isNaN(d.getTime())) return d;
  }

  return null;
}

export function normalizeDisposition(val: unknown): string {
  if (val == null) return 'UNKNOWN';
  const s = String(val).trim();
  if (NULL_DISPOSITIONS_LOWER.has(s.toLowerCase())) return 'UNKNOWN';
  return s.toUpperCase();
}

export function normalizeData(data: DataRow[], mapping: ColumnMapping): DataRow[] {
  const dispCol = mapping.disposition;
  const durCol = mapping.duration_sec;
  const dateCol = mapping.creation_date;

  let processedData = [...data];

    // Auto-detect if duration is in ms
  if (durCol) {
    const vals = processedData.map(r => parseFloat(String(r[durCol]))).filter(v => !isNaN(v) && v > 0);
    if (vals.length > 0) {
      const mean = vals.reduce((a,b)=>a+b,0) / vals.length;
      if (mean > 1000) {
        // likely milliseconds
        processedData = processedData.map(r => {
          const v = parseFloat(String(r[durCol]));
          return {...r, [durCol]: isNaN(v) ? r[durCol] : Math.round(v/1000)};
        });
      }
    }
  }

  // Handle all common date columns to ensure they're strings not raw Date objects in output
  const timeColsToFormat = [
    mapping.call_start_time,
    mapping.call_end_time,
    mapping.creation_date
  ].filter(Boolean) as string[];

  const phoneColsToFormat = [
    mapping.phone_number,
    mapping.bot_phone
  ].filter(Boolean) as string[];

  return processedData.map(row => {
    const normalized = {...row};
    if (dispCol) {
      normalized._disposition_normalized = normalizeDisposition(row[dispCol]);
    } else {
      normalized._disposition_normalized = 'UNKNOWN';
    }
    const effectiveDateCol = dateCol || mapping.call_start_time;
    if (effectiveDateCol) {
      normalized._date_parsed = parseDate(row[effectiveDateCol]);
    } else {
      normalized._date_parsed = null;
    }
    
    // Convert date objects in known columns to ISO strings to avoid issues
    timeColsToFormat.forEach(col => {
      const val = row[col];
      if (val instanceof Date) {
        if (!isNaN(val.getTime())) {
          normalized[col] = val.toISOString();
        } else {
           normalized[col] = '';
        }
      } else if (val && typeof val === 'string') {
          // If it's a string, try to parse it to ensure consistent ISO format
          const parsed = parseDate(val);
          if (parsed && !isNaN(parsed.getTime())) {
              normalized[col] = parsed.toISOString();
          }
      }
    });

    phoneColsToFormat.forEach(col => {
      const val = row[col];
      if (val != null) {
        normalized[col] = normalizePhoneNumber(val);
      }
    });

    return normalized;
  });
}

export function applyFiltersToData(
  rawData: DataRow[],
  filters: DashboardFilters,
  mapping: ColumnMapping,
  uniqueDispositions: string[],
  uniqueStatuses: string[],
  uniqueAgents: string[],
  uniqueHangupBy: string[],
  uniqueBotPhones: string[],
  uniqueCallAttempts: string[],
  uniqueCustomFilterValues: string[]
): DataRow[] {
  let data = [...rawData];

  // Date filter
  if (filters.datePreset !== 'all') {
    const now = new Date();
    let fromDate: Date | null = null;
    let toDate: Date | null = null;

    if (filters.datePreset === '7') {
      fromDate = new Date(now.getTime() - 7 * 86400000);
    } else if (filters.datePreset === '30') {
      fromDate = new Date(now.getTime() - 30 * 86400000);
    } else if (filters.datePreset === 'custom') {
      fromDate = filters.dateFrom ? new Date(filters.dateFrom) : null;
      toDate = filters.dateTo ? new Date(filters.dateTo + 'T23:59:59') : null;
    }

    if (fromDate || toDate) {
      data = data.filter(r => {
        const d = r._date_parsed;
        if (!d) return false;
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
        return true;
      });
    }
  }

  // Disposition filter
  if (filters.dispositions && filters.dispositions.length > 0 && filters.dispositions.length < uniqueDispositions.length) {
    data = data.filter(r => filters.dispositions!.includes(r._disposition_normalized || 'UNKNOWN'));
  }

  // Status filter
  const statusCol = mapping.call_status;
  if (statusCol && filters.callStatuses && filters.callStatuses.length > 0 && filters.callStatuses.length < uniqueStatuses.length) {
    data = data.filter(r => filters.callStatuses!.includes(String(r[statusCol] || '').trim() || 'Unknown'));
  }

  // Agent filter
  const agentCol = mapping.agent_name;
  if (agentCol && filters.agents && filters.agents.length > 0 && filters.agents.length < uniqueAgents.length) {
    data = data.filter(r => filters.agents!.includes(String(r[agentCol] || '').trim() || 'Unknown'));
  }

  // Duration filter
  const durCol = mapping.duration_sec;
  if (filters.durationMin > 0 && durCol) {
    data = data.filter(r => {
      const v = parseFloat(String(r[durCol]));
      return !isNaN(v) && v >= filters.durationMin;
    });
  }

  // Custom Column filter
  if (filters.customFilterColumn && filters.customFilterValues && filters.customFilterValues.length > 0 && filters.customFilterValues.length < uniqueCustomFilterValues.length) {
    data = data.filter(r => filters.customFilterValues!.includes(String(r[filters.customFilterColumn!] || '').trim() || 'Unknown'));
  }

  // Hangup By filter
  const hangupCol = mapping.call_hangup_by;
  if (hangupCol && filters.hangupBy && filters.hangupBy.length > 0 && filters.hangupBy.length < uniqueHangupBy.length) {
    data = data.filter(r => filters.hangupBy!.includes(String(r[hangupCol] || '').trim() || 'Unknown'));
  }

  // Bot Phone filter
  const botPhoneCol = mapping.bot_phone;
  if (botPhoneCol && filters.botPhones && filters.botPhones.length > 0 && filters.botPhones.length < uniqueBotPhones.length) {
    data = data.filter(r => filters.botPhones!.includes(String(r[botPhoneCol] || '').trim() || 'Unknown'));
  }

  // Call Attempts filter
  const attemptsCol = mapping.call_attempts;
  if (attemptsCol && filters.callAttempts && filters.callAttempts.length > 0 && filters.callAttempts.length < uniqueCallAttempts.length) {
    data = data.filter(r => filters.callAttempts!.includes(String(r[attemptsCol] || '').trim() || 'Unknown'));
  }

  // Phone Number filter
  const phoneCol = mapping.phone_number;
  if (phoneCol && filters.phoneNumber && filters.phoneNumber.trim().length > 0) {
    const searchPhone = filters.phoneNumber.trim().toLowerCase();
    data = data.filter(r => {
      const p = String(r[phoneCol] || '').trim().toLowerCase();
      return p.includes(searchPhone);
    });
  }

  return data;
}

export function countBy<T>(arr: T[], keyFn: (item: T) => string): Record<string, number> {
  const map: Record<string, number> = {};
  for (const item of arr) {
    const k = keyFn(item);
    map[k] = (map[k] || 0) + 1;
  }
  return map;
}

export function sortedEntries(obj: Record<string, number>, desc = true): [string, number][] {
  return Object.entries(obj).sort((a, b) => desc ? b[1] - a[1] : a[1] - b[1]);
}
