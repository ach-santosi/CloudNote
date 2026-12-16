import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import CodeMirror, { ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { githubDark, githubLight } from '@uiw/codemirror-theme-github';
import { EditorView } from '@codemirror/view';
import { openSearchPanel } from '@codemirror/search';
import { undo, redo } from '@codemirror/commands';
import { User } from '@supabase/supabase-js';

import { NoteTab, SyncStatus, ThemeMode, LanguageId } from './types';
import { detectLanguageFromFilename, getLanguageExtension } from './utils/languages';
import { generateId } from './utils/id';
import { supabase } from './lib/supabase';
import { Toolbar } from './components/Toolbar';
import { TabBar } from './components/TabBar';
import { MobileAccessoryBar } from './components/MobileAccessoryBar';
import { StatusBar } from './components/StatusBar';
import { AuthModal } from './components/AuthModal';
import { DebugPanel } from './components/DebugPanel';

const LOCAL_STORAGE_KEY = 'cloudpad_tabs_v1';
const ACTIVE_TAB_KEY = 'cloudpad_active_tab_v1';
const THEME_KEY = 'cloudpad_theme_v1';
const MANUAL_LANG_KEY = 'cloudpad_manual_lang_v1';
const PENDING_DELETES_KEY = 'cloudpad_pending_deletes_v1';
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

interface CloudMeta {
  updated_at: string;
  deleted_at: string | null;
}

interface CloudNoteRow {
  id: string;
  title: string;
  content: string;
  language: LanguageId;
  position: number;
  updated_at: string;
  deleted_at: string | null;
}

const createDefaultTab = (index = 1): NoteTab => ({
  id: generateId(),
  title: index === 1 ? 'welcome.md' : `untitled-${index}.txt`,
  content:
    index === 1
      ? `# Selamat Datang di CloudPad++\n\nEditor teks & kode modern bergaya Notepad++ dengan sinkronisasi lintas perangkat.\n\n- Klik **Sync Login** di pojok kanan atas untuk menyinkronkan catatan ke Laptop, iPad, dan HP.\n- Klik dua kali pada judul tab untuk mengganti nama (ekstensi seperti \`.js\`, \`.py\`, \`.json\` otomatis mengaktifkan syntax highlighting).\n`
      : '',
  language: index === 1 ? 'markdown' : 'plaintext',
  position: index - 1,
  updated_at: new Date().toISOString(),
  deleted_at: null,
});

const isLikelyBinary = (bytes: Uint8Array): boolean => {
  // BOM UTF-16 LE/BE -> bukan biner
  if (bytes.length >= 2) {
    const b0 = bytes[0];
    const b1 = bytes[1];
    if ((b0 === 0xff && b1 === 0xfe) || (b0 === 0xfe && b1 === 0xff)) {
      return false;
    }
  }

  const scan = Math.min(bytes.length, 8000);
  for (let i = 0; i < scan; i++) {
    if (bytes[i] === 0) return true;
  }
  return false;
};

const isSameContent = (a: NoteTab, b: NoteTab): boolean =>
  a.title === b.title &&
  a.content === b.content &&
  a.language === b.language &&
  a.position === b.position;

export default function App() {
  const isDebugMode = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('debug') === '1';
    } catch {
      return false;
    }
  }, []);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [tabs, setTabs] = useState<NoteTab[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const active = parsed.filter((t: NoteTab) => !t.deleted_at);
          if (active.length > 0) return active;
        }
      }
    } catch {}
    return [createDefaultTab(1)];
  });

  const [activeTabId, setActiveTabId] = useState<string>(() => {
    return localStorage.getItem(ACTIVE_TAB_KEY) || '';
  });

  const [wordWrap, setWordWrap] = useState(true);
  const [fontSize, setFontSize] = useState(14);
  const [cursorStats, setCursorStats] = useState({ line: 1, col: 1, selected: 0 });

  const [user, setUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('guest');
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [dirtyIds, setDirtyIds] = useState<string[]>([]);
  const [pendingDeletesList, setPendingDeletesList] = useState<string[]>([]);
  const [cloudMetaCount, setCloudMetaCount] = useState<number>(0);
  const [lastDebugEvent, setLastDebugEvent] = useState<string>('');

  const editorRef = useRef<ReactCodeMirrorRef>(null);
  const saveTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const dirtyIdsRef = useRef<Set<string>>(new Set());
  const pendingDeletesRef = useRef<Set<string>>(new Set());
  const cloudMetaRef = useRef<Record<string, CloudMeta>>({});
  const isFlushingRef = useRef(false);
  const flushAgainRef = useRef(false);
  const manualLangRef = useRef<Record<string, boolean>>({});
  const tabsRef = useRef<NoteTab[]>(tabs);
  const userRef = useRef<User | null>(null);
  const resyncRef = useRef<(() => void) | null>(null);

  const activeTab = useMemo(() => {
    return tabs.find((t) => t.id === activeTabId) || tabs[0];
  }, [tabs, activeTabId]);

  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);

  useEffect(() => {
    userRef.current = user;
    if (!user) {
      dirtyIdsRef.current.clear();
      setDirtyIds([]);
    }
  }, [user]);

  useEffect(() => {
    try {
      manualLangRef.current = JSON.parse(localStorage.getItem(MANUAL_LANG_KEY) || '{}');
    } catch {
      manualLangRef.current = {};
    }
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PENDING_DELETES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          pendingDeletesRef.current = new Set(parsed);
          setPendingDeletesList(parsed);
        }
      }
    } catch {}
  }, []);

  const markManualLanguage = (id: string) => {
    manualLangRef.current[id] = true;
    try {
      localStorage.setItem(MANUAL_LANG_KEY, JSON.stringify(manualLangRef.current));
    } catch {}
  };

  const mutateDirty = useCallback((fn: (s: Set<string>) => void) => {
    fn(dirtyIdsRef.current);
    setDirtyIds(Array.from(dirtyIdsRef.current));
  }, []);

  const mutatePendingDeletes = useCallback((fn: (s: Set<string>) => void) => {
    fn(pendingDeletesRef.current);
    const arr = Array.from(pendingDeletesRef.current);
    setPendingDeletesList(arr);
    try {
      localStorage.setItem(PENDING_DELETES_KEY, JSON.stringify(arr));
    } catch {}
  }, []);

  useEffect(() => {
    if (activeTab && activeTab.id !== activeTabId) {
      setActiveTabId(activeTab.id);
    }
  }, [activeTab, activeTabId]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const write = () => {
      try {
        const activeTabs = tabsRef.current.filter((t) => !t.deleted_at);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(activeTabs));
      } catch {}
    };
    const timer = setTimeout(write, 400);
    window.addEventListener('pagehide', write);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', write);
    };
  }, [tabs]);

  useEffect(() => {
    if (activeTabId) localStorage.setItem(ACTIVE_TAB_KEY, activeTabId);
  }, [activeTabId]);

  useEffect(() => {
    const timers = saveTimersRef.current;
    return () => {
      Object.values(timers).forEach((t) => clearTimeout(t));
    };
  }, []);

  // ---- Optimistic locking save per tab ----
  const performOptimisticSave = useCallback(
    async (
      tabToSave: NoteTab,
      currentUser: User
    ): Promise<'saved' | 'deleted-remote' | 'error'> => {
      const client = supabase;
      if (!client) return 'error';

      const prevMeta = cloudMetaRef.current[tabToSave.id];

      const { data: rawCloudRow, error: fetchErr } = await client
        .from('notes')
        .select('id, title, content, language, position, updated_at, deleted_at')
        .eq('id', tabToSave.id)
        .eq('user_id', currentUser.id)
        .maybeSingle();

      if (fetchErr) {
        setLastDebugEvent(`Fetch gagal: ${fetchErr.message}`);
        return 'error';
      }

      const cloudRow = rawCloudRow as CloudNoteRow | null;

      if (cloudRow) {
        const cloudUpdatedAt = cloudRow.updated_at;
        const cloudDeletedAt = cloudRow.deleted_at ?? null;

        // 1) Tombstone di cloud lebih baru -> jangan hidupkan lagi
        if (
          cloudDeletedAt &&
          new Date(cloudDeletedAt).getTime() >= new Date(tabToSave.updated_at).getTime()
        ) {
          mutateDirty((s) => s.delete(tabToSave.id));
          setTabs((prev) => {
            const filtered = prev.filter((t) => t.id !== tabToSave.id);
            const next = filtered.length > 0 ? filtered : [createDefaultTab(1)];
            tabsRef.current = next;
            return next;
          });
          cloudMetaRef.current[tabToSave.id] = {
            updated_at: cloudUpdatedAt,
            deleted_at: cloudDeletedAt,
          };
          setCloudMetaCount(Object.keys(cloudMetaRef.current).length);
          setLastDebugEvent(`Tombstone menang: ${tabToSave.title}`);
          return 'deleted-remote';
        }

        // 2) Deteksi konflik: cloud berubah sejak meta terakhir & isinya berbeda
        const remoteChangedSinceMeta =
          Boolean(prevMeta) && prevMeta.updated_at !== cloudUpdatedAt;

        const contentDiffers =
          cloudRow.title !== tabToSave.title ||
          cloudRow.content !== tabToSave.content ||
          cloudRow.language !== tabToSave.language ||
          cloudRow.position !== tabToSave.position;

        if (remoteChangedSinceMeta && contentDiffers) {
          const remoteTime = new Date(cloudUpdatedAt).getTime();
          const localTime = new Date(tabToSave.updated_at).getTime();

          if (remoteTime >= localTime) {
            // Remote lebih baru -> terima remote, simpan lokal sebagai conflict-copy
            const conflictTitle = `conflict-${tabToSave.title}`;
            const conflictCopy: NoteTab = {
              ...tabToSave,
              id: generateId(),
              title: conflictTitle,
              position: Math.max(0, ...tabsRef.current.map((x) => x.position)) + 1,
              updated_at: new Date().toISOString(),
              deleted_at: null,
            };

            setTabs((prev) => {
              const next = [
                ...prev.map((t) =>
                  t.id === tabToSave.id
                    ? {
                        ...t,
                        title: cloudRow.title,
                        content: cloudRow.content,
                        language: cloudRow.language,
                        position: cloudRow.position,
                        updated_at: cloudUpdatedAt,
                        deleted_at: null,
                      }
                    : t
                ),
                conflictCopy,
              ];
              tabsRef.current = next;
              return next;
            });

            mutateDirty((s) => {
              s.delete(tabToSave.id);
              s.add(conflictCopy.id);
            });

            flushAgainRef.current = true;

            cloudMetaRef.current[tabToSave.id] = {
              updated_at: cloudUpdatedAt,
              deleted_at: cloudDeletedAt,
            };
            setCloudMetaCount(Object.keys(cloudMetaRef.current).length);
            setLastDebugEvent(`Konflik: remote menang, lokal -> ${conflictTitle}`);
            return 'saved';
          }
        }
      }

      // 3) Tidak ada konflik -> upsert versi lokal
      const { error: upsertErr } = await client.from('notes').upsert({
        id: tabToSave.id,
        user_id: currentUser.id,
        title: tabToSave.title,
        content: tabToSave.content,
        language: tabToSave.language,
        position: tabToSave.position,
        updated_at: tabToSave.updated_at,
        deleted_at: null,
      });

      if (upsertErr) {
        setLastDebugEvent(`Upsert gagal: ${upsertErr.message}`);
        return 'error';
      }

      cloudMetaRef.current[tabToSave.id] = {
        updated_at: tabToSave.updated_at,
        deleted_at: null,
      };
      setCloudMetaCount(Object.keys(cloudMetaRef.current).length);
      mutateDirty((s) => s.delete(tabToSave.id));
      return 'saved';
    },
    [mutateDirty]
  );

  // ---- Flush: soft delete + optimistic save untuk semua dirty ----
  const flushSync = useCallback(async () => {
    if (isFlushingRef.current) {
      flushAgainRef.current = true;
      return;
    }

    isFlushingRef.current = true;
    let pass = 0;
    try {
      do {
        flushAgainRef.current = false;
        pass += 1;
        if (pass > 5) break;

        const client = supabase;
        const currentUser = userRef.current;
        if (!client || !currentUser || !navigator.onLine) break;

        setSyncStatus('syncing');

        // 1) Soft delete antrean hapus
        for (const id of Array.from(pendingDeletesRef.current)) {
          const nowIso = new Date().toISOString();
          const { error } = await client
            .from('notes')
            .update({ deleted_at: nowIso, updated_at: nowIso })
            .eq('id', id)
            .eq('user_id', currentUser.id);

          if (error) {
            setLastDebugEvent(`Soft-delete gagal: ${error.message}`);
            break;
          }
          mutatePendingDeletes((s) => s.delete(id));
          cloudMetaRef.current[id] = { updated_at: nowIso, deleted_at: nowIso };
        }

        // 2) Simpan semua dirty tabs
        const dirtyTabs = tabsRef.current.filter((t) => dirtyIdsRef.current.has(t.id));
        for (const t of dirtyTabs) {
          if (pendingDeletesRef.current.has(t.id)) {
            mutateDirty((s) => s.delete(t.id));
            continue;
          }

          const result = await performOptimisticSave(t, currentUser);
          if (result === 'error') break;
        }

        setCloudMetaCount(Object.keys(cloudMetaRef.current).length);

        if (dirtyIdsRef.current.size > 0 || pendingDeletesRef.current.size > 0) {
          setSyncStatus('error');
        } else {
          setSyncStatus('synced');
          setLastDebugEvent(`Synced ${new Date().toLocaleTimeString()}`);
        }
      } while (flushAgainRef.current);
    } finally {
      isFlushingRef.current = false;
    }
  }, [mutateDirty, mutatePendingDeletes, performOptimisticSave]);

  useEffect(() => {
    const handler = () => {
      if (userRef.current) void flushSync();
    };
    window.addEventListener('pagehide', handler);
    return () => window.removeEventListener('pagehide', handler);
  }, [flushSync]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setLastDebugEvent('Event: online');
      if (!userRef.current) return;
      if (resyncRef.current) {
        void resyncRef.current();
      } else {
        void flushSync();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      setLastDebugEvent('Event: offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushSync]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setIsOnline(navigator.onLine);
        if (!userRef.current) return;
        if (resyncRef.current) {
          void resyncRef.current();
        } else {
          void flushSync();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [flushSync]);

  // ---- Auth ----
  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // ---- Load + merge + realtime ----
  const userId = user?.id ?? null;

  useEffect(() => {
    const client = supabase;
    if (!client || !userId) {
      setSyncStatus('guest');
      resyncRef.current = null;
      return;
    }

    let isMounted = true;
    let channel: ReturnType<typeof client.channel> | null = null;

    const setupRealtime = () => {
      if (channel || !isMounted) return;
      channel = client
        .channel(`notes-sync-${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notes',
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
              const incoming = payload.new as NoteTab;

              cloudMetaRef.current[incoming.id] = {
                updated_at: incoming.updated_at,
                deleted_at: incoming.deleted_at ?? null,
              };
              setCloudMetaCount(Object.keys(cloudMetaRef.current).length);

              if (incoming.deleted_at) {
                const local = tabsRef.current.find((t) => t.id === incoming.id);
                const deletedTime = new Date(incoming.deleted_at).getTime();

                if (local && new Date(local.updated_at).getTime() > deletedTime) {
                  mutateDirty((s) => s.add(local.id));
                  return;
                }

                mutateDirty((s) => s.delete(incoming.id));
                mutatePendingDeletes((s) => s.delete(incoming.id));
                setTabs((prev) => {
                  const filtered = prev.filter((t) => t.id !== incoming.id);
                  const next = filtered.length > 0 ? filtered : [createDefaultTab(1)];
                  tabsRef.current = next;
                  return next;
                });
                setLastDebugEvent(`Realtime tombstone: ${incoming.title}`);
                return;
              }

              if (pendingDeletesRef.current.has(incoming.id)) return;

              const local = tabsRef.current.find((t) => t.id === incoming.id);
              if (local) {
                const incomingTime = new Date(incoming.updated_at).getTime();
                const localTime = new Date(local.updated_at).getTime();

                if (isSameContent(incoming, local)) {
                  mutateDirty((s) => s.delete(incoming.id));
                  return;
                }

                if (incomingTime <= localTime) return;

                mutateDirty((s) => s.delete(incoming.id));
                setTabs((prev) => {
                  const next = prev.map((t) =>
                    t.id === incoming.id ? { ...t, ...incoming, deleted_at: null } : t
                  );
                  tabsRef.current = next;
                  return next;
                });
                setLastDebugEvent(`Realtime update: ${incoming.title}`);
              } else {
                setTabs((prev) => {
                  const next = [...prev, { ...incoming, deleted_at: null }];
                  tabsRef.current = next;
                  return next;
                });
              }
            } else if (payload.eventType === 'DELETE') {
              const deletedId = payload.old?.id as string | undefined;
              if (!deletedId || pendingDeletesRef.current.has(deletedId)) return;
              delete cloudMetaRef.current[deletedId];
              setCloudMetaCount(Object.keys(cloudMetaRef.current).length);
              setTabs((prev) => {
                const filtered = prev.filter((t) => t.id !== deletedId);
                const next = filtered.length > 0 ? filtered : [createDefaultTab(1)];
                tabsRef.current = next;
                return next;
              });
            }
          }
        )
        .subscribe();
    };

    const loadAndMergeNotes = async () => {
      if (!isMounted) return;

      if (!navigator.onLine) {
        setSyncStatus('offline');
        setupRealtime();
        return;
      }

      setSyncStatus('syncing');
      const { data: cloudNotes, error } = await client
        .from('notes')
        .select('*')
        .eq('user_id', userId)
        .order('position', { ascending: true });

      if (!isMounted) return;
      if (error) {
        console.error('Failed to fetch notes:', error);
        setSyncStatus('error');
        setLastDebugEvent(`Load gagal: ${error.message}`);
        setupRealtime();
        return;
      }

      const existingCloud = (cloudNotes || []) as NoteTab[];
      const cloudById = new Map(existingCloud.map((n) => [n.id, n]));

      const nextMeta: Record<string, CloudMeta> = {};
      for (const n of existingCloud) {
        nextMeta[n.id] = {
          updated_at: n.updated_at,
          deleted_at: n.deleted_at ?? null,
        };
      }
      cloudMetaRef.current = nextMeta;
      setCloudMetaCount(Object.keys(nextMeta).length);

      for (const id of pendingDeletesRef.current) {
        cloudById.delete(id);
      }

      const merged: NoteTab[] = [];
      const existingConflictKeys = new Set(
        tabsRef.current
          .filter((x) => x.title.startsWith('conflict-'))
          .map((x) => `${x.title}::${x.content}`)
      );

      const maxInitialPos = Math.max(
        0,
        ...tabsRef.current.map((t) => t.position),
        ...existingCloud.map((c) => c.position)
      );

      const pushConflictCopy = (
        loser: NoteTab,
        baseTitle: string,
        position: number
      ) => {
        const conflictTitle = `conflict-${baseTitle}`;
        const key = `${conflictTitle}::${loser.content}`;
        if (existingConflictKeys.has(key)) return;
        existingConflictKeys.add(key);

        const conflictCopy: NoteTab = {
          id: generateId(),
          title: conflictTitle,
          content: loser.content,
          language: loser.language,
          position,
          updated_at: new Date().toISOString(),
          deleted_at: null,
        };
        merged.push(conflictCopy);
        mutateDirty((s) => s.add(conflictCopy.id));
        setLastDebugEvent(`Konflik disimpan: ${conflictTitle}`);
      };

      for (const t of tabsRef.current) {
        if (pendingDeletesRef.current.has(t.id)) continue;

        const cloud = cloudById.get(t.id);
        if (cloud) {
          cloudById.delete(t.id);

          if (cloud.deleted_at) {
            const deletedTime = new Date(cloud.deleted_at).getTime();
            const localTime = new Date(t.updated_at).getTime();

            if (localTime > deletedTime) {
              merged.push({ ...t, deleted_at: null });
              mutateDirty((s) => s.add(t.id));
            } else {
              mutateDirty((s) => s.delete(t.id));
            }
            continue;
          }

          if (isSameContent(t, cloud)) {
            merged.push({ ...cloud, deleted_at: null });
            mutateDirty((s) => s.delete(t.id));
            continue;
          }

          // Konten berbeda -> konflik
          const localTime = new Date(t.updated_at).getTime();
          const cloudTime = new Date(cloud.updated_at).getTime();

          if (cloudTime >= localTime) {
            // Cloud/online menang untuk tab utama
            merged.push({ ...cloud, deleted_at: null });
            mutateDirty((s) => s.delete(t.id));

            // Simpan versi offline yang kalah jadi conflict copy
            pushConflictCopy(t, t.title, maxInitialPos + 1);
          } else {
            // Lokal/offline menang untuk tab utama
            merged.push({ ...t, deleted_at: null });
            mutateDirty((s) => s.add(t.id));

            // Simpan versi cloud yang kalah jadi conflict copy
            pushConflictCopy(cloud, cloud.title, maxInitialPos + 1);
          }
          continue;
        }

        // Hanya lokal
        if (t.content.trim().length > 0 && t.title !== 'welcome.md') {
          merged.push({ ...t, deleted_at: null });
          mutateDirty((s) => s.add(t.id));
        } else {
          merged.push({ ...t, deleted_at: null });
        }
      }

      for (const cloud of cloudById.values()) {
        if (!cloud.deleted_at) {
          merged.push({ ...cloud, deleted_at: null });
        }
      }

      merged.sort((a, b) => a.position - b.position);
      const finalTabs = merged.length > 0 ? merged : [createDefaultTab(1)];

      // Sinkronkan ref sebelum flushSync agar tab conflict baru ikut ter-upload
      tabsRef.current = finalTabs;
      setTabs(finalTabs);

      setupRealtime();

      if (dirtyIdsRef.current.size > 0 || pendingDeletesRef.current.size > 0) {
        await flushSync();
      } else {
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
        setLastDebugEvent(`Loaded ${new Date().toLocaleTimeString()}`);
      }
    };

    resyncRef.current = () => {
      void loadAndMergeNotes();
    };

    loadAndMergeNotes();

    return () => {
      isMounted = false;
      resyncRef.current = null;
      if (channel) client.removeChannel(channel);
    };
  }, [userId, flushSync, mutateDirty, mutatePendingDeletes]);

  // ---- Save debounce per tab ----
  const scheduleCloudSave = useCallback(
    (tabToSave: NoteTab) => {
      const client = supabase;
      const currentUser = userRef.current;
      if (!client || !currentUser) return;

      if (pendingDeletesRef.current.has(tabToSave.id)) return;

      mutateDirty((s) => s.add(tabToSave.id));

      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }

      setSyncStatus('syncing');
      if (saveTimersRef.current[tabToSave.id]) {
        clearTimeout(saveTimersRef.current[tabToSave.id]);
      }

      saveTimersRef.current[tabToSave.id] = setTimeout(async () => {
        delete saveTimersRef.current[tabToSave.id];

        if (
          pendingDeletesRef.current.has(tabToSave.id) ||
          !tabsRef.current.some((t) => t.id === tabToSave.id)
        ) {
          mutateDirty((s) => s.delete(tabToSave.id));
          return;
        }

        const latest = tabsRef.current.find((t) => t.id === tabToSave.id);
        if (!latest) return;

        const result = await performOptimisticSave(latest, currentUser);
        if (result === 'error') {
          setSyncStatus(navigator.onLine ? 'error' : 'offline');
          return;
        }

        if (dirtyIdsRef.current.size > 0 || pendingDeletesRef.current.size > 0) {
          void flushSync();
        } else {
          setSyncStatus('synced');
          setLastDebugEvent(`Saved ${new Date().toLocaleTimeString()}`);
        }
      }, 800);
    },
    [mutateDirty, performOptimisticSave, flushSync]
  );

  const handleContentChange = (value: string) => {
    if (!activeTab) return;
    const updated: NoteTab = {
      ...activeTab,
      content: value,
      updated_at: new Date().toISOString(),
      deleted_at: null,
    };
    setTabs((prev) => {
      const next = prev.map((t) => (t.id === updated.id ? updated : t));
      tabsRef.current = next;
      return next;
    });
    scheduleCloudSave(updated);
  };

  const handleNewTab = () => {
    const newTab = createDefaultTab(
      Math.max(0, ...tabsRef.current.map((t) => t.position)) + 1
    );
    setTabs((prev) => {
      const next = [...prev, newTab];
      tabsRef.current = next;
      return next;
    });
    setActiveTabId(newTab.id);
    scheduleCloudSave(newTab);
  };

  const handleCloseTab = async (id: string) => {
    if (tabsRef.current.length <= 1) return;

    if (saveTimersRef.current[id]) {
      clearTimeout(saveTimersRef.current[id]);
      delete saveTimersRef.current[id];
    }

    const idx = tabsRef.current.findIndex((t) => t.id === id);
    const nextTabs = tabsRef.current.filter((t) => t.id !== id);
    tabsRef.current = nextTabs;
    setTabs(nextTabs);

    if (activeTabId === id) {
      const nextActive = nextTabs[Math.max(0, idx - 1)];
      setActiveTabId(nextActive.id);
    }

    mutateDirty((s) => s.delete(id));

    const currentUser = userRef.current;
    if (currentUser) {
      mutatePendingDeletes((s) => s.add(id));

      if (navigator.onLine) {
        void flushSync();
      } else {
        setSyncStatus('offline');
      }
    }
  };

  const handleRenameTab = (id: string, newTitle: string) => {
    const target = tabsRef.current.find((t) => t.id === id);
    if (!target) return;

    const updated: NoteTab = {
      ...target,
      title: newTitle,
      language: manualLangRef.current[id]
        ? target.language
        : detectLanguageFromFilename(newTitle),
      updated_at: new Date().toISOString(),
      deleted_at: null,
    };

    setTabs((prev) => {
      const next = prev.map((t) => (t.id === id ? updated : t));
      tabsRef.current = next;
      return next;
    });
    scheduleCloudSave(updated);
  };

  const handleDuplicateTab = (id: string) => {
    const target = tabsRef.current.find((t) => t.id === id);
    if (!target) return;
    const copy: NoteTab = {
      ...target,
      id: generateId(),
      title: `copy-${target.title}`,
      position: Math.max(0, ...tabsRef.current.map((x) => x.position)) + 1,
      updated_at: new Date().toISOString(),
      deleted_at: null,
    };
    setTabs((prev) => {
      const next = [...prev, copy];
      tabsRef.current = next;
      return next;
    });
    setActiveTabId(copy.id);
    scheduleCloudSave(copy);
  };

  const handleChangeLanguage = (lang: LanguageId) => {
    if (!activeTab) return;
    markManualLanguage(activeTab.id);
    const updated: NoteTab = {
      ...activeTab,
      language: lang,
      updated_at: new Date().toISOString(),
      deleted_at: null,
    };
    setTabs((prev) => {
      const next = prev.map((t) => (t.id === updated.id ? updated : t));
      tabsRef.current = next;
      return next;
    });
    scheduleCloudSave(updated);
  };

  const handleImportFile = (file: File) => {
    if (file.size > MAX_FILE_SIZE) {
      alert(`File terlalu besar (maksimal ${MAX_FILE_SIZE / 1024 / 1024} MB): ${file.name}`);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => alert(`Gagal membaca file: ${file.name}`);

    reader.onload = (e) => {
      const buffer = (e.target?.result as ArrayBuffer) || new ArrayBuffer(0);
      const bytes = new Uint8Array(buffer);

      if (isLikelyBinary(bytes)) {
        const ok = confirm(
          `"${file.name}" tampaknya berisi data biner. Membukanya sebagai teks dapat merusak isinya. Tetap buka?`
        );
        if (!ok) return;
      }

      let text: string;
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        text = new TextDecoder('utf-16le').decode(bytes);
      } else if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        text = new TextDecoder('utf-16be').decode(bytes);
      } else {
        text = new TextDecoder('utf-8').decode(bytes);
      }

      const importedTab: NoteTab = {
        id: generateId(),
        title: file.name,
        content: text,
        language: detectLanguageFromFilename(file.name),
        position: Math.max(0, ...tabsRef.current.map((t) => t.position)) + 1,
        updated_at: new Date().toISOString(),
        deleted_at: null,
      };
      setTabs((prev) => {
        const next = [...prev, importedTab];
        tabsRef.current = next;
        return next;
      });
      setActiveTabId(importedTab.id);
      scheduleCloudSave(importedTab);
    };

    reader.readAsArrayBuffer(file);
  };

  const handleExportFile = () => {
    if (!activeTab) return;
    const blob = new Blob([activeTab.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeTab.title || 'note.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const getView = () => editorRef.current?.view;

  const handleOpenSearch = () => {
    const view = getView();
    if (view) {
      view.focus();
      openSearchPanel(view);
    }
  };

  const handleUndo = () => {
    const view = getView();
    if (view) undo(view);
  };

  const handleRedo = () => {
    const view = getView();
    if (view) redo(view);
  };

  const handleInsertText = (text: string, cursorOffset = 0) => {
    const view = getView();
    if (!view) return;
    view.focus();
    const { from, to } = view.state.selection.main;
    view.dispatch({
      changes: { from, to, insert: text },
      selection: { anchor: from + text.length + cursorOffset },
    });
  };

  const handleTransformCase = (type: 'upper' | 'lower' | 'title') => {
    const view = getView();
    if (!view) return;
    const { from, to } = view.state.selection.main;
    if (from === to) return;
    const selectedText = view.state.sliceDoc(from, to);

    let transformed = selectedText;
    if (type === 'upper') transformed = selectedText.toUpperCase();
    if (type === 'lower') transformed = selectedText.toLowerCase();
    if (type === 'title') {
      transformed = selectedText.replace(
        /\w\S*/g,
        (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
      );
    }

    view.dispatch({
      changes: { from, to, insert: transformed },
      selection: { anchor: from, head: from + transformed.length },
    });
  };

  const handleLogout = async () => {
    Object.values(saveTimersRef.current).forEach((t) => clearTimeout(t));
    saveTimersRef.current = {};
    dirtyIdsRef.current.clear();
    setDirtyIds([]);
    mutatePendingDeletes((s) => s.clear());
    cloudMetaRef.current = {};
    setCloudMetaCount(0);
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setSyncStatus('guest');
  };

  const extensions = useMemo(() => {
    const base = [
      ...getLanguageExtension(activeTab?.language || 'plaintext'),
      EditorView.theme({
        '&': { fontSize: `${fontSize}px` },
        '.cm-gutters': { fontSize: `${fontSize}px` },
      }),
    ];
    if (wordWrap) {
      base.push(EditorView.lineWrapping);
    }
    return base;
  }, [activeTab?.language, wordWrap, fontSize]);

  const totalLines = useMemo(() => {
    return (activeTab?.content || '').split('\n').length;
  }, [activeTab?.content]);

  return (
    <div className="flex flex-col h-[100dvh] w-full bg-white dark:bg-[#0D1117] text-slate-900 dark:text-slate-100 overflow-hidden">
      <Toolbar
        theme={theme}
        onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        wordWrap={wordWrap}
        onToggleWordWrap={() => setWordWrap(!wordWrap)}
        fontSize={fontSize}
        onZoomIn={() => setFontSize((s) => Math.min(28, s + 1))}
        onZoomOut={() => setFontSize((s) => Math.max(10, s - 1))}
        onNewTab={handleNewTab}
        onImportFile={handleImportFile}
        onExportFile={handleExportFile}
        onOpenSearch={handleOpenSearch}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onTransformCase={handleTransformCase}
        userEmail={user?.email ?? null}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      <TabBar
        tabs={tabs}
        activeTabId={activeTab?.id || ''}
        dirtyIds={dirtyIds}
        onSelectTab={setActiveTabId}
        onNewTab={handleNewTab}
        onCloseTab={handleCloseTab}
        onRenameTab={handleRenameTab}
        onDuplicateTab={handleDuplicateTab}
      />

      <main className="flex-1 min-h-0 relative overflow-hidden select-text">
        <CodeMirror
          key={activeTab?.id || 'none'}
          ref={editorRef}
          value={activeTab?.content || ''}
          height="100%"
          className="h-full"
          theme={theme === 'dark' ? githubDark : githubLight}
          extensions={extensions}
          onChange={handleContentChange}
          onUpdate={(viewUpdate) => {
            if (viewUpdate.selectionSet || viewUpdate.docChanged) {
              const state = viewUpdate.state;
              const sel = state.selection.main;
              const lineObj = state.doc.lineAt(sel.head);
              setCursorStats({
                line: lineObj.number,
                col: sel.head - lineObj.from + 1,
                selected: Math.abs(sel.to - sel.from),
              });
            }
          }}
          basicSetup={{
            lineNumbers: true,
            highlightActiveLine: true,
            highlightActiveLineGutter: true,
            bracketMatching: true,
            closeBrackets: true,
            foldGutter: true,
            autocompletion: true,
            searchKeymap: true,
          }}
        />
      </main>

      <MobileAccessoryBar
        onInsertText={handleInsertText}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenSearch={handleOpenSearch}
      />

      <StatusBar
        line={cursorStats.line}
        col={cursorStats.col}
        selectedChars={cursorStats.selected}
        totalLines={totalLines}
        totalChars={(activeTab?.content || '').length}
        language={activeTab?.language || 'plaintext'}
        onChangeLanguage={handleChangeLanguage}
        syncStatus={isOnline ? syncStatus : user ? 'offline' : 'guest'}
      />

      {isDebugMode && (
        <DebugPanel
          online={isOnline}
          userEmail={user?.email ?? null}
          userId={userId}
          syncStatus={syncStatus}
          tabsCount={tabs.length}
          activeTabTitle={activeTab?.title ?? null}
          dirtyIds={dirtyIds}
          pendingDeletes={pendingDeletesList}
          cloudMetaCount={cloudMetaCount}
          lastEvent={lastDebugEvent}
          onResync={() => resyncRef.current?.()}
          onFlush={() => void flushSync()}
        />
      )}

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
