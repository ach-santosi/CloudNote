import React from 'react';
import { Undo2, Redo2, Search } from 'lucide-react';

interface MobileAccessoryBarProps {
  onInsertText: (text: string, cursorOffset?: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenSearch: () => void;
}

export const MobileAccessoryBar: React.FC<MobileAccessoryBarProps> = ({
  onInsertText,
  onUndo,
  onRedo,
  onOpenSearch,
}) => {
  const keyClass =
    'flex items-center justify-center h-9 min-w-[40px] px-2.5 rounded-md border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E242E] text-xs font-mono font-medium text-slate-800 dark:text-slate-200 active:bg-blue-600 active:text-white transition shrink-0';

  return (
    <div className="flex lg:hidden items-center gap-1.5 border-t border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#161B22] px-2 py-1.5 overflow-x-auto no-scrollbar">
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          onInsertText('  ');
        }}
        className={keyClass}
      >
        TAB
      </button>

      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          onUndo();
        }}
        className={keyClass}
        title="Undo"
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          onRedo();
        }}
        className={keyClass}
        title="Redo"
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          onOpenSearch();
        }}
        className={keyClass}
        title="Find"
      >
        <Search className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          onInsertText('{}', -1);
        }}
        className={keyClass}
      >
        {'{ }'}
      </button>

      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          onInsertText('()', -1);
        }}
        className={keyClass}
      >
        {'( )'}
      </button>

      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          onInsertText('""', -1);
        }}
        className={keyClass}
      >
        {'" "'}
      </button>

      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          onInsertText(';');
        }}
        className={keyClass}
      >
        ;
      </button>
    </div>
  );
};
