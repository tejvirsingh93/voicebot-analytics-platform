import { useDashboard } from '../../context/DashboardContext';
import { Button } from '@/components/ui/button';
import { Settings, Download, UploadCloud } from 'lucide-react';

export function Navbar() {
  const { filename, rawData } = useDashboard();
  
  const handleUploadClick = () => {
    // Reloads the page to reset state, simple way to "go back to upload screen"
    window.location.reload();
  };

  return (
    <nav className="sticky top-0 z-50 flex items-center h-[60px] px-6 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="flex items-center gap-3 font-extrabold text-base text-slate-900 mr-auto shrink-0">
        <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
        ORI Voicebot Analytics
      </div>
      
      {filename && (
        <div className="text-sm font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-1 mr-auto max-w-xs truncate ml-4 hidden md:block">
          {filename.replace(/\.[^.]+$/, '').replace(/_/g,' ').replace(/-/g,' ')}
        </div>
      )}
      
      <div className="flex items-center gap-3 ml-auto shrink-0">
        {rawData.length > 0 && (
          <>
            <Button variant="outline" size="sm" className="hidden sm:flex font-semibold" onClick={() => document.dispatchEvent(new CustomEvent('openMappingModal'))}>
              <Settings className="w-4 h-4 mr-2" />
              Column Mapping
            </Button>
            <Button variant="outline" size="sm" className="hidden sm:flex font-semibold" onClick={() => document.dispatchEvent(new CustomEvent('openExportModal'))}>
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
          </>
        )}
        
        <Button size="sm" className="font-semibold bg-blue-600 hover:bg-blue-700 text-white" onClick={handleUploadClick}>
          <UploadCloud className="w-4 h-4 mr-2" />
          Upload File
        </Button>
      </div>
    </nav>
  );
}