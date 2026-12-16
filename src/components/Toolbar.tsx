import React, { useRef, useState } from 'react';
import {
  FilePlus2,
  FolderOpen,
  Download,
  Search,
  Undo2,
  Redo2,
  WrapText,
  ZoomIn,
  ZoomOut,
  Sun,
  Moon,
  LogIn,
  LogOut,
  CaseSensitive,
  ChevronDown,
  FileCode2,
} from 'lucide-react';
import { ThemeMode } from '../types';

interface ToolbarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  wordWrap: boolean;
  onToggleWordWrap: () => void;
  fontSize: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onNewTab: () => void;
  onImportFile: (file: File) => void;
  onExportFile: () => void;
  onOpenSearch: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onTransformCase: (type: 'upper' | 'lower' | 'title') => void;
  userEmail: string | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  theme,
  onToggleTheme,
  wordWrap,
  onToggleWordWrap,
  fontSize,
  onZoomIn,
  onZoomOut,
  onNewTab,
  onImportFile,
  onExportFile,
  onOpenSearch,
  onUndo,
  onRedo,
  onTransformCase,
  userEmail,
  onOpenAuth,
  onLogout,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [caseMenuOpen, setCaseMenuOpen] = useState(false);

  const btnClass =
    'flex items-center justify-center h-9 min-w-[36px] px-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 active:scale-95 transition shrink-0';

  return (
    <header className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-[#161B22] px-2.5 py-1.5">
      {/* Brand + Scrollable Action Icons */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 pr-2 mr-1 border-r border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white shadow-sm">
            <FileCode2 className="h-4 w-4" />
          </div>
          <span className="hidden sm:inline text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            CloudPad<span className="text-blue-500">++</span>
          </span>
        </div>

        <button onClick={onNewTab} title="New Tab" className={btnClass}>
          <FilePlus2 className="h-4 w-4" />
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          title="Import File"
          className={btnClass}
        >
          <FolderOpen className="h-4 w-4" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportFile(file);
            e.target.value = '';
          }}
        />

        <button onClick={onExportFile} title="Download / Export Tab" className={btnClass}>
          <Download className="h-4 w-4" />
        </button>

        <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0" />

        <button onClick={onUndo} title="Undo" className={btnClass}>
          <Undo2 className="h-4 w-4" />
        </button>
        <button onClick={onRedo} title="Redo" className={btnClass}>
          <Redo2 className="h-4 w-4" />
        </button>
        <button onClick={onOpenSearch} title="Find & Replace (Ctrl+F)" className={btnClass}>
          <Search className="h-4 w-4" />
        </button>

        <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0" />

        <button
          onClick={onToggleWordWrap}
          title="Toggle Word Wrap"
          className={`${btnClass} ${
            wordWrap ? 'bg-blue-600/15 text-blue-600 dark:text-blue-400' : ''
          }`}
        >
          <WrapText className="h-4 w-4" />
        </button>

        <button onClick={onZoomOut} title="Zoom Out" className={btnClass}>
          <ZoomOut className="h-4 w-4" />
        </button>
        <span className="hidden md:inline text-[11px] font-mono text-slate-500 px-1 shrink-0">
          {fontSize}px
        </span>
        <button onClick={onZoomIn} title="Zoom In" className={btnClass}>
          <ZoomIn className="h-4 w-4" />
        </button>

        {/* Case Converter Dropdown */}
        <div className="relative shrink-0">
          <button
            onClick={() => setCaseMenuOpen(!caseMenuOpen)}
            title="Convert Text Case"
            className={`${btnClass} gap-0.5`}
          >
            <CaseSensitive className="h-4 w-4" />
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {caseMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setCaseMenuOpen(false)}
              />
              <div className="absolute left-0 top-10 z-40 w-36 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B22] py-1 shadow-xl text-xs">
                <button
                  onClick={() => {
                    onTransformCase('upper');
                    setCaseMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  UPPERCASE
                </button>
                <button
                  onClick={() => {
                    onTransformCase('lower');
                    setCaseMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  lowercase
                </button>
                <button
                  onClick={() => {
                    onTransformCase('title');
                    setCaseMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Title Case
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right Controls: Theme & Auth */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className={btnClass}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </button>

        {userEmail ? (
          <div className="flex items-center gap-1.5 pl-1">
            <span
              title={userEmail}
              className="hidden lg:inline-block max-w-[140px] truncate rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 text-xs text-emerald-500 dark:text-emerald-400"
            >
              {userEmail}
            </span>
            <button
              onClick={onLogout}
              title="Keluar (Logout)"
              className="flex items-center gap-1.5 h-9 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 h-9 px-3 rounded-md bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white shadow-sm transition"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Sync Login</span>
          </button>
        )}
      </div>
    </header>
  );
};
