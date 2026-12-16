import React from 'react';
import { CheckCircle2, RefreshCw, WifiOff, HardDrive, AlertCircle } from 'lucide-react';
import { LanguageId, SyncStatus } from '../types';
import { LANGUAGE_OPTIONS } from '../utils/languages';

interface StatusBarProps {
  line: number;
  col: number;
  selectedChars: number;
  totalLines: number;
  totalChars: number;
  language: LanguageId;
  onChangeLanguage: (lang: LanguageId) => void;
  syncStatus: SyncStatus;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  line,
  col,
  selectedChars,
  totalLines,
  totalChars,
  language,
  onChangeLanguage,
  syncStatus,
}) => {
  const renderSyncBadge = () => {
    switch (syncStatus) {
      case 'synced':
        return (
          <span className="flex items-center gap-1 text-emerald-500 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Synced</span>
          </span>
        );
      case 'syncing':
        return (
          <span className="flex items-center gap-1 text-blue-500 dark:text-blue-400">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            <span>Syncing...</span>
          </span>
        );
      case 'offline':
        return (
          <span className="flex items-center gap-1 text-amber-500 dark:text-amber-400">
            <WifiOff className="h-3.5 w-3.5" />
            <span>Offline - Local</span>
          </span>
        );
      case 'error':
        return (
          <span className="flex items-center gap-1 text-red-500">
            <AlertCircle className="h-3.5 w-3.5" />
            <span>Sync Error</span>
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <HardDrive className="h-3.5 w-3.5" />
            <span>Guest (Local)</span>
          </span>
        );
    }
  };

  return (
    <footer className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161B22] px-3 py-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 select-none">
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
        <span className="shrink-0">
          Ln {line}, Col {col}
        </span>
        {selectedChars > 0 && (
          <span className="text-blue-500 shrink-0">({selectedChars} sel)</span>
        )}
        <span className="hidden sm:inline shrink-0">
          {totalLines} lines · {totalChars} chars
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <select
          value={language}
          onChange={(e) => onChangeLanguage(e.target.value as LanguageId)}
          aria-label="Language Mode"
          className="bg-transparent font-mono text-[11px] text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
        >
          {LANGUAGE_OPTIONS.map((opt) => (
            <option
              key={opt.id}
              value={opt.id}
              className="bg-white dark:bg-[#161B22] text-slate-900 dark:text-slate-100"
            >
              {opt.label}
            </option>
          ))}
        </select>

        <span className="hidden md:inline">UTF-8</span>

        <div className="pl-2 border-l border-slate-200 dark:border-slate-800">
          {renderSyncBadge()}
        </div>
      </div>
    </footer>
  );
};
