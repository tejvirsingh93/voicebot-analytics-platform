import React, { useRef, useState } from 'react';
import type { CellValue } from 'exceljs';
import { useDashboard } from '../../context/DashboardContext';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { UploadCloud, FileSpreadsheet, ArrowRight } from 'lucide-react';
import { generateSampleData } from '../../utils/sampleData';
import type { DataRow } from '../../types';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

function excelCellValue(value: CellValue): DataRow[string] {
  if (value == null) return '';
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value !== 'object') return String(value);
  if ('result' in value && value.result != null) return excelCellValue(value.result);
  if ('richText' in value) return value.richText.map((item) => item.text).join('');
  if ('text' in value) return value.text;
  return String(value);
}

async function readWorkbook(file: File): Promise<DataRow[]> {
  if (file.name.toLowerCase().endsWith('.csv')) {
    const { default: Papa } = await import('papaparse');
    const parsed = Papa.parse<DataRow>(await file.text(), {
      header: true,
      skipEmptyLines: 'greedy',
    });
    if (parsed.errors.length > 0) {
      throw new Error(parsed.errors[0].message);
    }
    return parsed.data;
  }

  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error('The workbook does not contain a worksheet.');

  const rawHeaders = worksheet.getRow(1).values;
  if (!Array.isArray(rawHeaders)) throw new Error('The first row must contain column headers.');
  const headers = rawHeaders.slice(1).map((value) => String(excelCellValue(value)).trim());
  const rows: DataRow[] = [];

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const record: DataRow = {};
    let hasValue = false;
    headers.forEach((header, index) => {
      if (!header) return;
      const value = excelCellValue(row.getCell(index + 1).value);
      record[header] = value;
      if (value !== '') hasValue = true;
    });
    if (hasValue) rows.push(record);
  });
  return rows;
}

export function UploadZone() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { loadData } = useDashboard();
  const { toast } = useToast();
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    // Reset input so the same file can be selected again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleLoadSampleData = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const data = generateSampleData();
      loadData('Sample_Data.csv', data);
      toast({
        title: "Sample Data Loaded",
        description: `Loaded ${data.length} sample rows.`,
      });
    } catch (err: unknown) {
      toast({
        title: "Error Loading Sample Data",
        description: errorMessage(err),
        variant: "destructive"
      });
    }
  };

  const processFile = async (file: File) => {
    try {
      const data = await readWorkbook(file);
      if (data.length === 0) throw new Error('The file does not contain any data rows.');
      loadData(file.name, data);
      toast({
        title: "File Uploaded Successfully",
        description: `Loaded ${file.name} with ${data.length} rows.`,
      });
    } catch (err: unknown) {
      toast({
        title: "Error Parsing File",
        description: errorMessage(err),
        variant: "destructive"
      });
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto group">
      <div className={`relative rounded-xl transition-all duration-300 ${isDragging ? 'scale-[1.02]' : 'hover:scale-[1.01]'}`}>
        <div className={`absolute -inset-1 rounded-xl bg-gradient-to-r from-primary/30 to-primary/10 opacity-70 blur-xl transition-all duration-300 ${isDragging ? 'opacity-100 blur-2xl' : 'group-hover:opacity-100'}`} />
        
        <Card 
          className={`relative w-full p-12 sm:p-16 text-center border-2 border-dashed transition-all duration-300 cursor-pointer overflow-hidden
            ${isDragging 
              ? 'border-primary bg-primary/5 shadow-2xl shadow-primary/20' 
              : 'border-border/60 hover:border-primary/50 bg-card hover:bg-accent/5 shadow-xl shadow-black/5'
            }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          {isDragging && (
            <div className="absolute inset-0 bg-primary/5 backdrop-blur-[1px] pointer-events-none" />
          )}
          
          <div className="relative z-10 flex flex-col items-center">
            <div className={`flex justify-center mb-8 transition-transform duration-500 ${isDragging ? '-translate-y-2 scale-110' : ''}`}>
              <div className="relative">
                <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full scale-150" />
                <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center text-primary shadow-inner backdrop-blur-sm transition-all duration-300 ${isDragging ? 'rotate-12 scale-110 shadow-primary/30' : 'group-hover:rotate-6'}`}>
                  <FileSpreadsheet size={40} className="drop-shadow-sm" />
                </div>
                <div className={`absolute -bottom-2 -right-2 w-10 h-10 rounded-full bg-background border shadow-sm flex items-center justify-center text-primary transition-all duration-300 ${isDragging ? 'scale-110' : ''}`}>
                  <UploadCloud size={20} />
                </div>
              </div>
            </div>
            
            <h2 className="text-3xl font-extrabold mb-3 text-foreground tracking-tight">
              {isDragging ? 'Drop it here!' : 'Drop your attempt report here'}
            </h2>
            <p className="text-muted-foreground mb-8 text-base max-w-md">
              We accept <span className="font-semibold text-foreground">.xlsx</span> and <span className="font-semibold text-foreground">.csv</span> formats. Your data is analyzed entirely in your browser—nothing is sent to a server.
            </p>
            
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept=".xlsx,.csv" 
              onChange={handleFileChange}
            />
            
            <Button 
              size="lg" 
              className="font-semibold px-8 h-12 rounded-full shadow-lg shadow-primary/20 transition-all hover:shadow-primary/40 hover:-translate-y-0.5 group/btn" 
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
            >
              Select File to Upload
              <ArrowRight className="w-4 h-4 ml-2 transition-transform group-hover/btn:translate-x-1" />
            </Button>
            
            <button
              type="button"
              className="mt-6 text-sm text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 group/sample"
              onClick={handleLoadSampleData}
            >
              <span>Don't have data?</span>
              <span className="font-semibold underline underline-offset-4 group-hover/sample:text-primary">
                Try with sample data
              </span>
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
