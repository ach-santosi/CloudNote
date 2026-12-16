import React, { useState } from 'react';
import { Plus, X, ChevronDown, Edit2, Copy, Check } from 'lucide-react';
import { NoteTab } from '../types';
import { LANGUAGE_OPTIONS } from '../utils/languages';

interface TabBarProps {
  tabs: NoteTab[];
  activeTabId: string;
  dirtyIds: string[];
  onSelectTab: (id: string) => void;
  onNewTab: () => void;
  onCloseTab: (id: string) => void;
  onRenameTab: (id: string, newTitle: string) => void;
  onDuplicateTab: (id: string) => void;
}

export const TabBar: React.FC<TabBarProps> = ({
  tabs,
  activeTabId,
  dirtyIds,
  onSelectTab,
  onNewTab,
  onCloseTab,
  onRenameTab,
  onDuplicateTab,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const startRename = (tab: NoteTab) => {
    setEditingId(tab.id);
    setDraftTitle(tab.title);
  };

  const commitRename = () => {
    if (editingId && draftTitle.trim()) {
      onRenameTab(editingId, draftTitle.trim());
    }
    setEditingId(null);
  };

  const getLangBadge = (langId?: string) => {
    return LANGUAGE_OPTIONS.find((l) => l.id === langId) || LANGUAGE_OPTIONS[0];
  };

  return (
    <>
      {/* MOBILE COMPACT TAB SWITCHER (< 640px) */}
      <div className="flex sm:hidden items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0D1117] px-2.5 py-1.5">
        <button
          onClick={() => setMobileDrawerOpen(true)}
          className="flex items-center gap-2 min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] px-3 py-1.5 text-left"
        >
          <span className={`text-[10px] font-mono font-bold ${getLangBadge(activeTab?.language).color}`}>
            {getLangBadge(activeTab?.language).badge}
          </span>
          <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
            {activeTab?.title || 'untitled.txt'}
          </span>
          <span className="ml-auto flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
            ({tabs.length}) <ChevronDown className="h-3.5 w-3.5" />
          </span>
        </button>

        <button
          onClick={onNewTab}
          className="ml-2 flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shrink-0"
          title="New Tab"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* MOBILE TAB DRAWER MODAL */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm sm:hidden">
          <div className="max-h-[75dvh] rounded-t-2xl border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] p-4 flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Daftar Tab ({tabs.length})
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    onNewTab();
                    setMobileDrawerOpen(false);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Tab Baru
                </button>
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-2 overflow-y-auto space-y-1.5">
              {tabs.map((tab) => {
                const isActive = tab.id === activeTabId;
                const badge = getLangBadge(tab.language);
                return (
                  <div
                    key={tab.id}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                      isActive
                        ? 'border-blue-500/40 bg-blue-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1117]'
                    }`}
                  >
                    {editingId === tab.id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          autoFocus
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && commitRename()}
                          className="w-full rounded bg-slate-900 px-2 py-1 text-xs text-white border border-blue-500 focus:outline-none"
                        />
                        <button onClick={commitRename} className="text-emerald-400 p-1">
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            onSelectTab(tab.id);
                            setMobileDrawerOpen(false);
                          }}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          <span className={`text-[10px] font-mono font-bold ${badge.color}`}>
                            {badge.badge}
                          </span>
                          <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                            {tab.title}
                          </span>
                          {dirtyIds.includes(tab.id) && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                              title="Belum tersinkron ke cloud"
                            />
                          )}
                        </button>

                        <div className="flex items-center gap-1 ml-2">
                          <button
                            onClick={() => startRename(tab)}
                            className="p-1.5 text-slate-400 hover:text-blue-400"
                            title="Rename"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => onDuplicateTab(tab.id)}
                            className="p-1.5 text-slate-400 hover:text-blue-400"
                            title="Duplicate"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          {tabs.length > 1 && (
                            <button
                              onClick={() => onCloseTab(tab.id)}
                              className="p-1.5 text-slate-400 hover:text-red-400"
                              title="Close"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP & TABLET HORIZONTAL TAB BAR (>= 640px) */}
      <div className="hidden sm:flex items-center border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0D1117] px-1.5 pt-1 gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const badge = getLangBadge(tab.language);

          return (
            <div
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              onDoubleClick={() => startRename(tab)}
              title="Double-click to rename"
              className={`group relative flex items-center gap-2 min-w-[120px] max-w-[210px] h-9 px-3 rounded-t-lg border-t border-x cursor-pointer transition select-none shrink-0 ${
                isActive
                  ? 'bg-white dark:bg-[#161B22] border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                  : 'bg-transparent border-transparent text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40'
              }`}
            >
              {isActive && (
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-blue-500 rounded-t-lg" />
              )}

              <span className={`text-[10px] font-mono font-bold shrink-0 ${badge.color}`}>
                {badge.badge}
              </span>

              {editingId === tab.id ? (
                <input
                  autoFocus
                  value={draftTitle}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename();
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  className="w-full bg-slate-100 dark:bg-slate-900 px-1 py-0.5 text-xs rounded border border-blue-500 focus:outline-none"
                />
              ) : (
                <span className="truncate text-xs flex-1">{tab.title}</span>
              )}

              {dirtyIds.includes(tab.id) && editingId !== tab.id && (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                  title="Belum tersinkron ke cloud"
                />
              )}

              {tabs.length > 1 && editingId !== tab.id && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 rounded p-0.5 hover:bg-slate-300/60 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}

        <button
          onClick={onNewTab}
          title="New Tab"
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-200 transition shrink-0 ml-0.5"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </>
  );
};
