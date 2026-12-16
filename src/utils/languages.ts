import { Extension } from '@codemirror/state';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { sql } from '@codemirror/lang-sql';
import { php } from '@codemirror/lang-php';
import { xml } from '@codemirror/lang-xml';
import { LanguageId } from '../types';

export interface LanguageOption {
  id: LanguageId;
  label: string;
  badge: string;
  color: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { id: 'plaintext', label: 'Plain Text', badge: 'TXT', color: 'text-slate-400' },
  { id: 'javascript', label: 'JavaScript', badge: 'JS', color: 'text-yellow-400' },
  { id: 'typescript', label: 'TypeScript', badge: 'TS', color: 'text-blue-400' },
  { id: 'python', label: 'Python', badge: 'PY', color: 'text-emerald-400' },
  { id: 'html', label: 'HTML', badge: 'HTML', color: 'text-orange-400' },
  { id: 'css', label: 'CSS', badge: 'CSS', color: 'text-sky-400' },
  { id: 'json', label: 'JSON', badge: 'JSON', color: 'text-amber-400' },
  { id: 'markdown', label: 'Markdown', badge: 'MD', color: 'text-purple-400' },
  { id: 'sql', label: 'SQL', badge: 'SQL', color: 'text-pink-400' },
  { id: 'php', label: 'PHP', badge: 'PHP', color: 'text-indigo-400' },
  { id: 'xml', label: 'XML', badge: 'XML', color: 'text-teal-400' },
];

export function detectLanguageFromFilename(filename: string): LanguageId {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'js':
    case 'jsx':
    case 'mjs':
      return 'javascript';
    case 'ts':
    case 'tsx':
      return 'typescript';
    case 'py':
      return 'python';
    case 'html':
    case 'htm':
      return 'html';
    case 'css':
    case 'scss':
      return 'css';
    case 'json':
      return 'json';
    case 'md':
    case 'markdown':
      return 'markdown';
    case 'sql':
      return 'sql';
    case 'php':
      return 'php';
    case 'xml':
    case 'svg':
      return 'xml';
    default:
      return 'plaintext';
  }
}

export function getLanguageExtension(lang: LanguageId): Extension[] {
  switch (lang) {
    case 'javascript':
      return [javascript({ jsx: true })];
    case 'typescript':
      return [javascript({ jsx: true, typescript: true })];
    case 'python':
      return [python()];
    case 'html':
      return [html()];
    case 'css':
      return [css()];
    case 'json':
      return [json()];
    case 'markdown':
      return [markdown()];
    case 'sql':
      return [sql()];
    case 'php':
      return [php()];
    case 'xml':
      return [xml()];
    default:
      return [];
  }
}
