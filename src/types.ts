export type LanguageId =
  | 'plaintext'
  | 'javascript'
  | 'typescript'
  | 'python'
  | 'html'
  | 'css'
  | 'json'
  | 'markdown'
  | 'sql'
  | 'php'
  | 'xml';

export interface NoteTab {
  id: string;
  title: string;
  content: string;
  language: LanguageId;
  position: number;
  updated_at: string;
  deleted_at?: string | null;
}

export type SyncStatus = 'guest' | 'synced' | 'syncing' | 'offline' | 'error';

export type ThemeMode = 'dark' | 'light';
