import React, { useState } from 'react';
import { SyncStatus } from '../types';

interface DebugPanelProps {
  online: boolean;
  userEmail: string | null;
  userId: string | null;
  syncStatus: SyncStatus;
  tabsCount: number;
  activeTabTitle: string | null;
  dirtyIds: string[];
  pendingDeletes: string[];
  cloudMetaCount: number;
  lastEvent: string;
  onResync: () => void;
  onFlush: () => void;
}

export const DebugPanel: React.FC<DebugPanelProps> = ({
  online,
  userEmail,
  userId,
  syncStatus,
  tabsCount,
  activeTabTitle,
  dirtyIds,
  pendingDeletes,
  cloudMetaCount,
  lastEvent,
  onResync,
  onFlush,
}) => {
  const [open, setOpen] = useState(true);

  const copyInfo = () => {
    const payload = {
      online,
      userEmail,
      userId: userId ? `${userId.slice(0, 8)}...` : null,
      syncStatus,
      tabsCount,
      activeTabTitle,
      dirtyIds,
      pendingDeletes,
      cloudMetaCount,
      lastEvent,
    };
    void navigator.clipboard?.writeText(JSON.stringify(payload, null, 2));
  };

  return (
    <div className="fixed bottom-16 right-2 z-50 text-[11px] font-mono">
      {open ? (
        <div className="w-72 max-w-[92vw] rounded-lg border border-slate-600 bg-slate-900/95 text-slate-100 shadow-xl p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-bold text-emerald-400">DEBUG (?debug=1)</span>
            <div className="flex gap-1">
              <button
                onClick={copyInfo}
                className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600"
              >
                Copy
              </button>
              <button
                onClick={() => setOpen(false)}
                className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600"
              >
                Tutup
              </button>
            </div>
          </div>

          <div className="space-y-0.5 break-all">
            <div>
              <span className="text-slate-400">Online:</span>{' '}
              <span className={online ? 'text-emerald-400' : 'text-amber-400'}>
                {String(online)}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Status:</span> {syncStatus}
            </div>
            <div>
              <span className="text-slate-400">User:</span>{' '}
              {userEmail || (userId ? `${userId.slice(0, 8)}...` : 'guest')}
            </div>
            <div>
              <span className="text-slate-400">Tabs:</span> {tabsCount} |{' '}
              <span className="text-slate-400">CloudMeta:</span> {cloudMetaCount}
            </div>
            <div>
              <span className="text-slate-400">Active:</span> {activeTabTitle || '-'}
            </div>
            <div>
              <span className="text-slate-400">Dirty ({dirtyIds.length}):</span>{' '}
              {dirtyIds.length > 0
                ? dirtyIds.map((id) => id.slice(0, 6)).join(', ')
                : '-'}
            </div>
            <div>
              <span className="text-slate-400">PendingDel ({pendingDeletes.length}):</span>{' '}
              {pendingDeletes.length > 0
                ? pendingDeletes.map((id) => id.slice(0, 6)).join(', ')
                : '-'}
            </div>
            <div>
              <span className="text-slate-400">Event:</span> {lastEvent || '-'}
            </div>
          </div>

          <div className="flex gap-1.5 mt-2">
            <button
              onClick={onResync}
              className="flex-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white"
            >
              Resync
            </button>
            <button
              onClick={onFlush}
              className="flex-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              Flush
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-600 text-slate-100 shadow-lg"
        >
          DEBUG
        </button>
      )}
    </div>
  );
};
