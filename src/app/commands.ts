// One table of commands. The key handler, the command menu and the help sheet all read it, so they cannot disagree.
import { AREAS, PRIORITIES, STATUSES } from '../model/types.ts';
import * as app from './store.ts';
import type { Page, Trial } from './store.ts';

export interface Command {
  id: string;
  title: string;
  group: 'Issue' | 'Moving around' | 'View' | 'Project';
  keys?: readonly string[];
  needsIssue?: boolean;
  page?: Page; // opens this page of the command menu instead of closing it
  onlyKeys?: boolean; // left out of the command menu, where it would make no sense
  run(): void;
}
const menu = (page: Page) => () => app.set({ dialog: { kind: 'command', page } });

export const COMMANDS: readonly Command[] = [
  { id: 'status', title: 'Set status', group: 'Issue', keys: ['s'], needsIssue: true, page: 'status', run: menu('status') },
  { id: 'priority', title: 'Set priority', group: 'Issue', keys: ['p'], needsIssue: true, page: 'priority', run: menu('priority') },
  { id: 'area', title: 'Set area', group: 'Issue', keys: ['a'], needsIssue: true, page: 'area', run: menu('area') },
  { id: 'open', title: 'Open issue', group: 'Issue', keys: ['Enter', 'o'], needsIssue: true, run: () => app.show() },
  { id: 'pick', title: 'Select or deselect', group: 'Issue', keys: ['x'], needsIssue: true, run: () => app.pick() },
  { id: 'later', title: 'Next column, or one hour later', group: 'Issue', keys: ['shift+ArrowRight'], needsIssue: true, onlyKeys: true, run: () => app.nudge(1) },
  { id: 'earlier', title: 'Previous column, or one hour earlier', group: 'Issue', keys: ['shift+ArrowLeft'], needsIssue: true, onlyKeys: true, run: () => app.nudge(-1) },
  { id: 'lower', title: 'One place down', group: 'Issue', keys: ['alt+ArrowDown'], needsIssue: true, onlyKeys: true, run: () => app.shift(1) },
  { id: 'higher', title: 'One place up', group: 'Issue', keys: ['alt+ArrowUp'], needsIssue: true, onlyKeys: true, run: () => app.shift(-1) },
  { id: 'delete', title: 'Delete issue', group: 'Issue', keys: ['Backspace', 'Delete'], needsIssue: true, run: () => app.remove() },

  { id: 'down', title: 'Down', group: 'Moving around', keys: ['j', 'ArrowDown'], onlyKeys: true, run: () => app.move(1) },
  { id: 'up', title: 'Up', group: 'Moving around', keys: ['k', 'ArrowUp'], onlyKeys: true, run: () => app.move(-1) },
  { id: 'right', title: 'Column to the right', group: 'Moving around', keys: ['l', 'ArrowRight'], onlyKeys: true, run: () => app.sideways(1) },
  { id: 'left', title: 'Column to the left', group: 'Moving around', keys: ['h', 'ArrowLeft'], onlyKeys: true, run: () => app.sideways(-1) },
  { id: 'stretch-down', title: 'Extend selection down', group: 'Moving around', keys: ['shift+ArrowDown', 'shift+j'], onlyKeys: true, run: () => app.move(1, true) },
  { id: 'stretch-up', title: 'Extend selection up', group: 'Moving around', keys: ['shift+ArrowUp', 'shift+k'], onlyKeys: true, run: () => app.move(-1, true) },
  { id: 'all', title: 'Select everything shown', group: 'Moving around', keys: ['mod+a'], run: () => app.pickAll() },
  { id: 'back', title: 'Close one layer', group: 'Moving around', keys: ['Escape'], onlyKeys: true, run: () => app.back() },

  { id: 'list', title: 'Show as list', group: 'View', keys: ['1'], run: () => app.go({ layout: 'list' }) },
  { id: 'board', title: 'Show as board', group: 'View', keys: ['2'], run: () => app.go({ layout: 'board' }) },
  { id: 'hours', title: 'Show the 72 hours', group: 'View', keys: ['3'], run: () => app.go({ layout: 'hours' }) },
  { id: 'swap', title: 'List or board', group: 'View', keys: ['mod+b'], onlyKeys: true, run: () => app.go({ layout: app.get().layout === 'board' ? 'list' : 'board' }) },
  { id: 'filter', title: 'Filter', group: 'View', keys: ['/', 'f'], run: () => document.getElementById('filter')?.focus() },
  { id: 'theme', title: 'Switch light and dark', group: 'View', keys: ['t'], run: () => {
    const { style } = document.documentElement;
    style.colorScheme = (style.colorScheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('hour72-theme', style.colorScheme); } catch { /* blocked storage: the choice lasts until the tab closes */ }
  } },
  { id: 'edges', title: 'Show an edge case', group: 'View', page: 'edges', run: menu('edges') },

  { id: 'new', title: 'New issue', group: 'Project', keys: ['c'], run: () => app.set({ dialog: { kind: 'new', status: 'todo' } }) },
  { id: 'menu', title: 'Command menu', group: 'Project', keys: ['mod+k'], onlyKeys: true, run: menu('all') },
  { id: 'undo', title: 'Undo', group: 'Project', keys: ['mod+z'], run: () => app.undoLast() },
  { id: 'redo', title: 'Redo', group: 'Project', keys: ['mod+shift+z', 'mod+y'], run: () => app.redoLast() },
  { id: 'keys', title: 'Keyboard shortcuts', group: 'Project', keys: ['?'], run: () => app.set({ dialog: { kind: 'keys' } }) },
  { id: 'link', title: 'Copy link to this view', group: 'Project', run: () => { navigator.clipboard.writeText(location.href).then(() => app.toast('Link copied'), () => app.toast('This browser did not allow copying')); } },
  { id: 'file', title: 'Download as JSON', group: 'Project', run: () => download() },
  { id: 'reset', title: 'Put the plan back', group: 'Project', run: () => app.set({ dialog: { kind: 'reset' } }) },
];

export const EDGES: readonly { id: Trial | null; title: string }[] = [
  { id: 'slow', title: 'Storage answers after 2.5 seconds' },
  { id: 'blocked', title: 'The browser refuses to save' },
  { id: 'empty', title: 'A project without issues' },
  { id: 'broken', title: 'Three saved records are broken' },
  { id: 'many', title: '1,000 issues, some with awful titles' },
  { id: null, title: 'Back to my own plan' },
];

/** A page of choices: what the command menu lists after "Set status", "Set priority" and so on. */
export function choices(page: Page): { id: string; title: string; run(): void }[] {
  if (page === 'status') return STATUSES.map((s) => ({ id: s.id, title: s.name, run: () => app.edit({ status: s.id }) }));
  if (page === 'priority') return PRIORITIES.map((p) => ({ id: String(p.id), title: p.name, run: () => app.edit({ priority: p.id }) }));
  if (page === 'area') return AREAS.map((a) => ({ id: a.id, title: a.name, run: () => app.edit({ area: a.id }) }));
  return EDGES.map((e) => ({ id: e.id ?? 'none', title: e.title, run: () => { location.search = e.id ? `?try=${e.id}` : ''; } }));
}

export function download() {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([app.asFile()], { type: 'application/json' }));
  link.download = 'hour72.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// ---------- keys ----------
/** "mod" is Cmd on a Mac and Ctrl elsewhere. Shift is only named for letters, digits and named keys: "?" already needs it. */
export function combo(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): string {
  const plain = e.key.length > 1 || /[a-z0-9]/i.test(e.key);
  return `${e.ctrlKey || e.metaKey ? 'mod+' : ''}${e.altKey ? 'alt+' : ''}${e.shiftKey && plain ? 'shift+' : ''}${e.key.length === 1 ? e.key.toLowerCase() : e.key}`;
}
const byKey = new Map(COMMANDS.flatMap((c) => (c.keys ?? []).map((key) => [key, c] as const)));
export function onKey(e: KeyboardEvent) {
  if (app.get().dialog || !app.get().ready || e.defaultPrevented) return;
  const field = (e.target as HTMLElement).closest?.<HTMLElement>('input:not([type=checkbox]), textarea, select');
  const pressed = combo(e);
  // Inside a field the keys belong to the field. Escape leaves it and keeps what was typed.
  if (field && pressed === 'Escape') { e.preventDefault(); return field.blur(); }
  if (field && pressed !== 'mod+k') return;
  // Enter on a button or link belongs to that button or link.
  if (pressed === 'Enter' && (e.target as HTMLElement).closest?.('button, a, summary')) return;
  const command = byKey.get(pressed);
  if (!command || (command.needsIssue && !app.targets().length)) return;
  e.preventDefault();
  command.run();
}
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const SHOWN: Record<string, string> = { mod: isMac ? '⌘' : 'Ctrl', alt: isMac ? '⌥' : 'Alt', shift: '⇧', ArrowDown: '↓', ArrowUp: '↑', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Backspace: '⌫', Delete: 'Del' };
export const keyNames = (key: string) => key.split('+').map((k) => SHOWN[k] ?? (k.length === 1 ? k.toUpperCase() : k));
