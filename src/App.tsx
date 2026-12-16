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

const LOCAL_STORAGE_KEY = 'cloudpad_tabs_v1';
const ACTIVE_TAB_KEY = 'cloudpad_active_tab_v1';
const THEME_KEY = 'cloudpad_theme_v1';
const MANUAL_LANG_KEY = 'cloudpad_manual_lang_v1';
const PENDING_DELETES_KEY = 'cloudpad_pending_deletes_v1';
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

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
});

const isLikelyBinary = (bytes: Uint8Array): boolean => {
  // BOM UTF-16 LE/BE -> bukan biner (setiap karakter ASCII punya byte 0)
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

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [tabs, setTabs] = useState<NoteTab[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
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

  const editorRef = useRef<ReactCodeMirrorRef>(null);
  const saveTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const dirtyIdsRef = useRef<Set<string>>(new Set());
  const pendingDeletesRef = useRef<Set<string>>(new Set());
  const isFlushingRef = useRef(false);
  const manualLangRef = useRef<Record<string, boolean>>({});
  const tabsRef = useRef<NoteTab[]>(tabs);
  const userRef = useRef<User | null>(null);
  const resyncRef = useRef<(() => void) | null>(null);

  const activeTab = useMemo(() => {
    return tabs.find((t) => t.id === activeTabId) || tabs[0];
  }, [tabs, activeTabId]);

  // ---- Ref mirrors agar callback tidak menangkap state basi ----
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

  // ---- Bahasa yang dipilih manual tidak boleh ditimpa saat rename ----
  useEffect(() => {
    try {
      manualLangRef.current = JSON.parse(localStorage.getItem(MANUAL_LANG_KEY) || '{}');
    } catch {
      manualLangRef.current = {};
    }
  }, []);

  // ---- Restore antrean delete dari localStorage ----
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PENDING_DELETES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) pendingDeletesRef.current = new Set(parsed);
      }
    } catch {}
  }, []);

  const markManualLanguage = (id: string) => {
    manualLangRef.current[id] = true;
    try {
      localStorage.setItem(MANUAL_LANG_KEY, JSON.stringify(manualLangRef.current));
    } catch {}
  };

  // ---- Mutator dirty set (ref + state agar UI ikut refresh) ----
  const mutateDirty = useCallback((fn: (s: Set<string>) => void) => {
    fn(dirtyIdsRef.current);
    setDirtyIds(Array.from(dirtyIdsRef.current));
  }, []);

  // ---- Mutator pending deletes (ref + persist ke localStorage) ----
  const mutatePendingDeletes = useCallback((fn: (s: Set<string>) => void) => {
    fn(pendingDeletesRef.current);
    try {
      localStorage.setItem(
        PENDING_DELETES_KEY,
        JSON.stringify(Array.from(pendingDeletesRef.current))
      );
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

  // ---- Persist localStorage: debounce + flush saat pagehide ----
  useEffect(() => {
    const write = () => {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tabsRef.current));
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

  // ---- Bersihkan timer saat unmount ----
  useEffect(() => {
    const timers = saveTimersRef.current;
    return () => {
      Object.values(timers).forEach((t) => clearTimeout(t));
    };
  }, []);

  // ---- Flush: kirim semua perubahan yang belum tersinkron (delete + upsert) ----
  // Mutex via isFlushingRef mencegah dua flush paralel.
  const flushSync = useCallback(async () => {
    if (isFlushingRef.current) return;
    isFlushingRef.current = true;
    try {
      const client = supabase;
      const currentUser = userRef.current;
      if (!client || !currentUser || !navigator.onLine) return;

      setSyncStatus('syncing');

      for (const id of Array.from(pendingDeletesRef.current)) {
        const { error } = await client
          .from('notes')
          .delete()
          .eq('id', id)
          .eq('user_id', currentUser.id);
        if (error) break; // jaringan bermasalah, coba lagi saat event online berikutnya
        mutatePendingDeletes((s) => s.delete(id));
      }

      const dirtyTabs = tabsRef.current.filter((t) => dirtyIdsRef.current.has(t.id));
      for (const t of dirtyTabs) {
        // Jangan upsert jika tab ternyata sudah dihapus/antre delete
        if (pendingDeletesRef.current.has(t.id)) {
          mutateDirty((s) => s.delete(t.id));
          continue;
        }
        const { error } = await client
          .from('notes')
          .upsert({
            id: t.id,
            user_id: currentUser.id,
            title: t.title,
            content: t.content,
            language: t.language,
            position: t.position,
            updated_at: t.updated_at,
          });
        if (error) break;
        mutateDirty((s) => s.delete(t.id));
      }

      if (dirtyIdsRef.current.size > 0 || pendingDeletesRef.current.size > 0) {
        setSyncStatus('error');
      } else {
        setSyncStatus('synced');
      }
    } finally {
      isFlushingRef.current = false;
    }
  }, [mutateDirty, mutatePendingDeletes]);

  // ---- Flush cloud best-effort saat pagehide ----
  useEffect(() => {
    const handler = () => {
      if (userRef.current) void flushSync();
    };
    window.addEventListener('pagehide', handler);
    return () => window.removeEventListener('pagehide', handler);
  }, [flushSync]);

  // ---- Online/offline: online memicu resync penuh (fetch + merge + flush) ----
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (!userRef.current) return;
      if (resyncRef.current) {
        void resyncRef.current();
      } else {
        void flushSync();
      }
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushSync]);

  // ---- Mobile: saat tab/app kembali ke foreground, cek status & resync ----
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

  // ---- Auth session ----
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

  // ---- Load + merge cloud, langganan realtime ----
  // Dependensi pakai userId (bukan objek user) agar token refresh tidak
  // memicu refetch + resubscribe. Pending deletes difilter dari cloud.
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

              // Abaikan event untuk note yang sedang antre delete
              if (pendingDeletesRef.current.has(incoming.id)) {
                return;
              }

              const local = tabsRef.current.find((t) => t.id === incoming.id);
              if (local) {
                const incomingTime = new Date(incoming.updated_at).getTime();
                const localTime = new Date(local.updated_at).getTime();

                // Echo detection tahan terhadap pemotongan presisi timestamp
                const isSamePayload =
                  incoming.title === local.title &&
                  incoming.content === local.content &&
                  incoming.language === local.language &&
                  incoming.position === local.position;

                if (isSamePayload) {
                  mutateDirty((s) => s.delete(incoming.id));
                  return;
                }

                if (incomingTime <= localTime) {
                  // Lokal lebih baru -> abaikan data lama
                  return;
                }

                // Perubahan dari perangkat lain yang lebih baru -> terima
                mutateDirty((s) => s.delete(incoming.id));
                setTabs((prev) =>
                  prev.map((t) => (t.id === incoming.id ? { ...t, ...incoming } : t))
                );
              } else {
                setTabs((prev) => [...prev, incoming]);
              }
            } else if (payload.eventType === 'DELETE') {
              const deletedId = payload.old?.id as string | undefined;
              if (!deletedId || pendingDeletesRef.current.has(deletedId)) return;
              setTabs((prev) => {
                const filtered = prev.filter((t) => t.id !== deletedId);
                return filtered.length > 0 ? filtered : [createDefaultTab(1)];
              });
            }
          }
        )
        .subscribe();
    };

    const loadAndMergeNotes = async () => {
      if (!isMounted) return;

      // Offline: jangan fetch sia-sia; subscribe tetap disiapkan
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
        setupRealtime();
        return;
      }

      const existingCloud = (cloudNotes || []) as NoteTab[];
      const cloudById = new Map(existingCloud.map((n) => [n.id, n]));

      // Buang note yang sedang antre delete agar tidak "hidup lagi"
      for (const id of pendingDeletesRef.current) {
        cloudById.delete(id);
      }

      const merged: NoteTab[] = [];

      for (const t of tabsRef.current) {
        // Jika tab lokal sedang antre delete, jangan dimasukkan ke merged
        if (pendingDeletesRef.current.has(t.id)) continue;

        const cloud = cloudById.get(t.id);
        if (cloud) {
          cloudById.delete(t.id);
          if (new Date(t.updated_at) > new Date(cloud.updated_at)) {
            // Lokal lebih baru (mis. edit saat offline) -> lokal menang, upload ulang
            merged.push(t);
            mutateDirty((s) => s.add(t.id));
          } else {
            merged.push(cloud);
          }
        } else if (t.content.trim().length > 0 && t.title !== 'welcome.md') {
          // Hanya di lokal dan punya isi -> upload (welcome.md & tab kosong tidak)
          merged.push(t);
          mutateDirty((s) => s.add(t.id));
        } else {
          merged.push(t);
        }
      }
      merged.push(...cloudById.values()); // sisa cloud-only
      merged.sort((a, b) => a.position - b.position);

      setTabs(merged.length > 0 ? merged : [createDefaultTab(1)]);

      // Subscribe SETELAH merge agar event realtime tidak tertimpa setTabs
      setupRealtime();

      // Penting: pending deletes juga harus memicu flushSync!
      if (dirtyIdsRef.current.size > 0 || pendingDeletesRef.current.size > 0) {
        await flushSync();
      } else {
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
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
  }, [userId, flushSync, mutateDirty]);

  // ---- Save: debounce per tab, offline -> tetap ditandai dirty & tersimpan lokal ----
  const scheduleCloudSave = useCallback(
    (tabToSave: NoteTab) => {
      const client = supabase;
      const currentUser = userRef.current;
      if (!client || !currentUser) return;

      // Jika tab sedang antre delete, jangan jadwalkan upsert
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

        // Guard: jangan upsert jika tab sudah dihapus atau antre delete
        if (
          pendingDeletesRef.current.has(tabToSave.id) ||
          !tabsRef.current.some((t) => t.id === tabToSave.id)
        ) {
          mutateDirty((s) => s.delete(tabToSave.id));
          return;
        }

        // Ambil versi terbaru dari state lokal (bisa saja berubah selama debounce)
        const latest = tabsRef.current.find((t) => t.id === tabToSave.id);
        if (!latest) return;

        const { error } = await client.from('notes').upsert({
          id: latest.id,
          user_id: currentUser.id,
          title: latest.title,
          content: latest.content,
          language: latest.language,
          position: latest.position,
          updated_at: latest.updated_at,
        });

        if (error) {
          setSyncStatus(navigator.onLine ? 'error' : 'offline');
          return; // tetap dirty; flushSync mencoba ulang saat online
        }
        mutateDirty((s) => s.delete(latest.id));
        setSyncStatus(
          dirtyIdsRef.current.size > 0 || pendingDeletesRef.current.size > 0
            ? 'syncing'
            : 'synced'
        );
      }, 800);
    },
    [mutateDirty]
  );

  const handleContentChange = (value: string) => {
    if (!activeTab) return;
    const updated: NoteTab = {
      ...activeTab,
      content: value,
      updated_at: new Date().toISOString(),
    };
    setTabs((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    scheduleCloudSave(updated);
  };

  const handleNewTab = () => {
    const newTab = createDefaultTab(tabsRef.current.length + 1);
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    scheduleCloudSave(newTab);
  };

  const handleCloseTab = async (id: string) => {
    if (tabsRef.current.length <= 1) return;

    // Batalkan timer save yang masih tertunda agar tidak resurrect note
    if (saveTimersRef.current[id]) {
      clearTimeout(saveTimersRef.current[id]);
      delete saveTimersRef.current[id];
    }

    const idx = tabsRef.current.findIndex((t) => t.id === id);
    const nextTabs = tabsRef.current.filter((t) => t.id !== id);
    setTabs(nextTabs);

    if (activeTabId === id) {
      const nextActive = nextTabs[Math.max(0, idx - 1)];
      setActiveTabId(nextActive.id);
    }

    mutateDirty((s) => {
      s.delete(id);
    });

    const client = supabase;
    const currentUser = userRef.current;
    if (client && currentUser && navigator.onLine) {
      const { error } = await client
        .from('notes')
        .delete()
        .eq('id', id)
        .eq('user_id', currentUser.id);
      if (error) mutatePendingDeletes((s) => s.add(id)); // gagal -> antre
    } else if (currentUser) {
      mutatePendingDeletes((s) => s.add(id)); // offline -> antre (persisted)
    }
  };

  // Side effect di luar updater agar tidak dipanggil ganda oleh React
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
    };

    setTabs((prev) => prev.map((t) => (t.id === id ? updated : t)));
    scheduleCloudSave(updated);
  };

  const handleDuplicateTab = (id: string) => {
    const target = tabsRef.current.find((t) => t.id === id);
    if (!target) return;
    const copy: NoteTab = {
      ...target,
      id: generateId(),
      title: `copy-${target.title}`,
      position: tabsRef.current.length,
      updated_at: new Date().toISOString(),
    };
    setTabs((prev) => [...prev, copy]);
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
    };
    setTabs((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    scheduleCloudSave(updated);
  };

  const handleImportFile = (file: File) => {
    if (file.size > MAX_FILE_SIZE) {
      alert(`File terlalu besar (maksimal ${MAX_FILE_SIZE / 1024 / 1024} MB): ${file.name}`);
      return;
    }

    const reader = new FileReader();

    reader.onerror = () => {
      alert(`Gagal membaca file: ${file.name}`);
    };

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
        position: tabsRef.current.length,
        updated_at: new Date().toISOString(),
      };
      setTabs((prev) => [...prev, importedTab]);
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
        {/* key per tab: memastikan undo history tidak bocor antar-tab */}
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

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
