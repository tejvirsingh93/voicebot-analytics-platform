import { useState } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';

interface MultiSelectProps {
  options: string[];
  selectedValues: string[] | null;
  onChange: (values: string[] | null) => void;
  placeholder?: string;
  defaultAllSelected?: boolean;
}

export function MultiSelect({ options, selectedValues, onChange, placeholder = "All", defaultAllSelected = true }: MultiSelectProps) {
  const [search, setSearch] = useState('');
  
  const filteredOptions = options.filter(o => o.toLowerCase().includes(search.toLowerCase()));
  const isAllSelected = defaultAllSelected 
    ? (selectedValues === null || selectedValues.length === options.length)
    : (selectedValues !== null && selectedValues.length === options.length);
  
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      onChange(defaultAllSelected ? null : options);
    } else {
      onChange([]);
    }
  };

  const handleToggle = (option: string, checked: boolean) => {
    const current = (selectedValues === null && defaultAllSelected) ? [...options] : (selectedValues || []);
    let next: string[];
    
    if (checked) {
      next = [...current, option];
    } else {
      next = current.filter(val => val !== option);
    }
    
    if (next.length === options.length && defaultAllSelected) {
      onChange(null);
    } else {
      onChange(next);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-8 max-w-[200px] justify-between text-xs font-normal">
          <span className="truncate">
            {(selectedValues === null && defaultAllSelected)
              ? placeholder 
              : ((selectedValues?.length ?? 0) === 0 && !defaultAllSelected)
                ? placeholder
                : `${selectedValues?.length ?? 0} selected`}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="start">
        <div className="p-2">
          <Input 
            placeholder="Search..." 
            value={search} 
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 text-xs"
          />
        </div>
        <DropdownMenuSeparator />
        <div className="max-h-64 overflow-y-auto">
          {search === '' && (
            <DropdownMenuCheckboxItem
              checked={isAllSelected}
              onCheckedChange={handleSelectAll}
              onSelect={(e) => e.preventDefault()}
              className="font-semibold text-primary"
            >
              Select All
            </DropdownMenuCheckboxItem>
          )}
          {filteredOptions.map((option) => {
            const isChecked = (defaultAllSelected && selectedValues === null) || (selectedValues?.includes(option) ?? false);
            return (
              <DropdownMenuCheckboxItem
                key={option}
                checked={isChecked}
                onCheckedChange={(checked) => handleToggle(option, checked)}
                onSelect={(e) => e.preventDefault()}
                className="text-xs"
              >
                {option}
              </DropdownMenuCheckboxItem>
            );
          })}
          {filteredOptions.length === 0 && (
            <div className="p-2 text-xs text-center text-muted-foreground">No results found</div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}