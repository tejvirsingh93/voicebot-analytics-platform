import { useDashboard } from '../../context/DashboardContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MultiSelect } from './MultiSelect';
import { RotateCcw, ChevronDown, ChevronUp, Settings2 } from 'lucide-react';
import { InfoTooltip } from '@/components/ui/info-tooltip';
import { useState } from 'react';

export function FilterBar() {
  const { filters, updateFilters, resetFilters, uniqueDispositions, uniqueStatuses, uniqueAgents, uniqueHangupBy, uniqueBotPhones, uniqueCallAttempts, uniqueCustomFilterValues, allColumns, rawData } = useDashboard();
  const [showAdvanced, setShowAdvanced] = useState(false);

  if (rawData.length === 0) return null;

  const handleDatePresetChange = (value: string) => {
    updateFilters({ datePreset: value });
  };

  const handleDurationPresetChange = (value: string) => {
    if (value === 'custom') {
      updateFilters({ durationPreset: 'custom' });
    } else {
      updateFilters({ durationPreset: value, durationMin: parseInt(value) || 0 });
    }
  };

  const activeFilterCount = [
    filters.datePreset !== 'all',
    filters.dispositions !== null && filters.dispositions.length < uniqueDispositions.length,
    filters.callStatuses !== null && filters.callStatuses.length < uniqueStatuses.length,
    filters.agents !== null && filters.agents.length < uniqueAgents.length,
    filters.durationPreset !== '0' || filters.durationMin > 0,
    filters.customFilterValues !== null && filters.customFilterValues.length < uniqueCustomFilterValues.length,
    filters.hangupBy !== null && filters.hangupBy.length < uniqueHangupBy.length,
    filters.botPhones !== null && filters.botPhones.length < uniqueBotPhones.length,
    filters.callAttempts !== null && filters.callAttempts.length < uniqueCallAttempts.length,
    filters.phoneNumber !== ''
  ].filter(Boolean).length;

  return (
    <div className="flex flex-wrap items-center gap-4 bg-background border-b border-border px-6 py-3 shadow-sm transition-colors z-10 relative">
      
      {/* DATE */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
          Date
          <InfoTooltip content="Filter records based on creation or call start time." />
          {filters.datePreset !== 'all' && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
        </label>
        <Select value={filters.datePreset} onValueChange={handleDatePresetChange}>
          <SelectTrigger className="h-8 w-[140px] text-xs">
            <SelectValue placeholder="All Dates" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Dates</SelectItem>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="custom">Custom</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* CUSTOM DATE (IF SELECTED) */}
      {filters.datePreset === 'custom' && (
        <>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">From</label>
            <Input 
              type="date" 
              className="h-8 w-[130px] text-xs font-mono" 
              value={filters.dateFrom || ''} 
              onChange={(e) => updateFilters({ dateFrom: e.target.value })} 
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">To</label>
            <Input 
              type="date" 
              className="h-8 w-[130px] text-xs font-mono" 
              value={filters.dateTo || ''} 
              onChange={(e) => updateFilters({ dateTo: e.target.value })} 
            />
          </div>
        </>
      )}

      {/* DISPOSITION */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
          Disposition
          <InfoTooltip content="The final outcome classification of the call." />
          {filters.dispositions !== null && filters.dispositions.length < uniqueDispositions.length && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
        </label>
        <MultiSelect 
          options={uniqueDispositions} 
          selectedValues={filters.dispositions} 
          onChange={(vals) => updateFilters({ dispositions: vals })} 
          placeholder="All Dispositions"
        />
      </div>

      {/* CALL STATUS */}
      {uniqueStatuses.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            Call Status
            <InfoTooltip content="The connectivity status of the attempt (e.g., Answered, No Answer, Failed)." />
            {filters.callStatuses !== null && filters.callStatuses.length < uniqueStatuses.length && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
          </label>
          <MultiSelect 
            options={uniqueStatuses} 
            selectedValues={filters.callStatuses} 
            onChange={(vals) => updateFilters({ callStatuses: vals })} 
            placeholder="All Statuses"
          />
        </div>
      )}

      {/* AGENT / CAMPAIGN */}
      {uniqueAgents.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            Agent / Campaign
            <InfoTooltip content="Filter by the assigned agent or campaign name." />
            {filters.agents !== null && filters.agents.length < uniqueAgents.length && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
          </label>
          <MultiSelect 
            options={uniqueAgents} 
            selectedValues={filters.agents} 
            onChange={(vals) => updateFilters({ agents: vals })} 
            placeholder="All Agents"
          />
        </div>
      )}

      {/* DURATION */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
          Duration
          <InfoTooltip content="Show only calls that lasted at least this long." />
          {(filters.durationPreset !== '0' || filters.durationMin > 0) && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
        </label>
        <Select value={filters.durationPreset} onValueChange={handleDurationPresetChange}>
          <SelectTrigger className="h-8 w-[140px] text-xs">
            <SelectValue placeholder="All Durations" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">All Durations</SelectItem>
            <SelectItem value="15">&gt; 15 sec</SelectItem>
            <SelectItem value="30">&gt; 30 sec</SelectItem>
            <SelectItem value="60">&gt; 60 sec</SelectItem>
            <SelectItem value="120">&gt; 120 sec</SelectItem>
            <SelectItem value="180">&gt; 180 sec</SelectItem>
            <SelectItem value="custom">Custom</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* CUSTOM DURATION */}
      {filters.durationPreset === 'custom' && (
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Seconds</label>
          <Input 
            type="number" 
            min="0"
            className="h-8 w-[100px] text-xs font-mono" 
            value={filters.durationMin || ''} 
            onChange={(e) => updateFilters({ durationMin: parseInt(e.target.value) || 0 })} 
          />
        </div>
      )}

      {/* ACTIONS */}
      <div className="flex items-end ml-auto gap-2">
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => setShowAdvanced(!showAdvanced)} 
          className="h-8 text-xs text-muted-foreground hover:text-foreground"
        >
          <Settings2 className="w-3.5 h-3.5 mr-1.5" />
          Advanced
          {showAdvanced ? <ChevronUp className="w-3.5 h-3.5 ml-1" /> : <ChevronDown className="w-3.5 h-3.5 ml-1" />}
        </Button>
        <Button variant="ghost" size="sm" onClick={resetFilters} className="h-8 text-xs text-muted-foreground hover:text-foreground">
          <RotateCcw className="w-3 h-3 mr-1.5" />
          Reset
        </Button>
        {activeFilterCount > 0 && (
          <span className="inline-flex items-center justify-center px-2 py-0.5 text-[10px] font-bold leading-none text-primary-foreground bg-primary rounded-full h-5">
            {activeFilterCount}
          </span>
        )}
      </div>

      {/* ADVANCED FILTERS */}
      {showAdvanced && (
        <div className="w-full flex flex-wrap items-center gap-4 pt-3 mt-1 border-t border-border/50">
          {/* CUSTOM COLUMN FILTER */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              Custom Filter
              <InfoTooltip content="Filter by any column in the dataset." />
              {filters.customFilterValues !== null && filters.customFilterValues.length < uniqueCustomFilterValues.length && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
            </label>
            <div className="flex items-center gap-2">
              <Select 
                value={filters.customFilterColumn || ''} 
                onValueChange={(val) => updateFilters({ customFilterColumn: val, customFilterValues: null })}
              >
                <SelectTrigger className="h-8 w-[140px] text-xs">
                  <SelectValue placeholder="Select Column" />
                </SelectTrigger>
                <SelectContent>
                  {allColumns.map(col => (
                    <SelectItem key={col} value={col}>{col}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {filters.customFilterColumn && (
                <MultiSelect 
                  options={uniqueCustomFilterValues} 
                  selectedValues={filters.customFilterValues} 
                  onChange={(vals) => updateFilters({ customFilterValues: vals })} 
                  placeholder="All Values"
                />
              )}
            </div>
          </div>

          {/* HANGUP BY */}
          {uniqueHangupBy.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                Hangup By
                <InfoTooltip content="Who terminated the call (e.g. USER, BOT)." />
                {filters.hangupBy !== null && filters.hangupBy.length < uniqueHangupBy.length && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
              </label>
              <MultiSelect 
                options={uniqueHangupBy} 
                selectedValues={filters.hangupBy} 
                onChange={(vals) => updateFilters({ hangupBy: vals })} 
                placeholder="All Hangups"
              />
            </div>
          )}

          {/* BOT PHONE */}
          {uniqueBotPhones.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                Bot Phone
                <InfoTooltip content="The bot number that made the call." />
                {filters.botPhones !== null && filters.botPhones.length < uniqueBotPhones.length && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
              </label>
              <MultiSelect 
                options={uniqueBotPhones} 
                selectedValues={filters.botPhones} 
                onChange={(vals) => updateFilters({ botPhones: vals })} 
                placeholder="All Bot Phones"
              />
            </div>
          )}

          {/* CALL ATTEMPTS */}
          {uniqueCallAttempts.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                Call Attempt
                <InfoTooltip content="Filter by the attempt number (e.g. 1st attempt, 2nd attempt)." />
                {filters.callAttempts !== null && filters.callAttempts.length < uniqueCallAttempts.length && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
              </label>
              <MultiSelect 
                options={uniqueCallAttempts} 
                selectedValues={filters.callAttempts} 
                onChange={(vals) => updateFilters({ callAttempts: vals })} 
                placeholder="All Attempts"
              />
            </div>
          )}

          {/* PHONE NUMBER SEARCH */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              Phone Number
              <InfoTooltip content="Search by contact's phone number." />
              {filters.phoneNumber && <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>}
            </label>
            <Input 
              type="text" 
              className="h-8 w-[160px] text-xs font-mono" 
              placeholder="Search number..."
              value={filters.phoneNumber} 
              onChange={(e) => updateFilters({ phoneNumber: e.target.value })} 
            />
          </div>
        </div>
      )}
    </div>
  );
}