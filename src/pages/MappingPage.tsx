import { useState } from 'react';
import { useDashboard } from '@/context/DashboardContext';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { CONCEPT_VARIANTS } from '@/utils/dataProcessing';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Settings } from 'lucide-react';
import type { ColumnMapping } from '@/types';

export function MappingPage() {
  const { allColumns, columnMapping, updateMapping } = useDashboard();
  const { toast } = useToast();

  const [localMapping, setLocalMapping] = useState<Record<string, string | undefined>>(
    () => ({ ...columnMapping })
  );

  const handleSaveMapping = () => {
    updateMapping(localMapping as ColumnMapping);
    toast({ title: 'Column mapping saved!', description: 'Data has been re-processed.' });
  };

  const cleanColumns = allColumns.filter(c => !c.startsWith('_'));

  return (
    <div className="flex-1 overflow-y-auto p-8 max-w-4xl mx-auto w-full">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Settings className="w-8 h-8" />
            Column Mapping
          </h1>
          <p className="text-muted-foreground mt-2">
            Map your dataset columns to the required concepts for analysis.
          </p>
        </div>
        <Button onClick={handleSaveMapping} size="lg" className="sm:self-center">Save Mapping</Button>
      </div>

      <div className="bg-card border border-border rounded-xl shadow-sm p-6 mb-8">
        <div className="space-y-4">
          {Object.keys(CONCEPT_VARIANTS).map(concept => {
            const mapped = localMapping[concept];
            return (
              <div key={concept} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 py-3 border-b border-border last:border-0 transition-colors">
                <div className="font-mono text-sm font-bold w-48 shrink-0 text-foreground">{concept}</div>
                <div className="shrink-0 w-24">
                  {mapped 
                    ? <span className="px-2 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400">Mapped</span>
                    : <span className="px-2 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400">Unmapped</span>
                  }
                </div>
                <div className="flex-1 font-mono text-sm text-muted-foreground truncate min-w-[120px]">
                  {mapped || '—'}
                </div>
                <div className="shrink-0 w-[240px]">
                  <Select 
                    value={mapped || "none"} 
                    onValueChange={(val) => setLocalMapping(prev => ({ ...prev, [concept]: val === "none" ? undefined : val }))}
                  >
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="— Not mapped —" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Not mapped —</SelectItem>
                      {cleanColumns.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
