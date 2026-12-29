// Everything that sits above, below or on top of the list.
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { EDGES, download } from '../app/commands.ts';
import { edit, go, redoLast, remove, rows, set, undoLast } from '../app/store.ts';
import type { Layout } from '../model/query.ts';
import { Keys } from './bits.tsx';
import { useApp } from './hooks.ts';
import { Icon } from './Icons.tsx';

const LAYOUTS: readonly { id: Layout; name: string }[] = [{ id: 'list', name: 'List' }, { id: 'board', name: 'Board' }, { id: 'hours', name: 'Hours' }];

export function Switch() {
  const { layout } = useApp();
  return (
    <div className="switch" role="group" aria-label="Show as" style={{ '--n': LAYOUTS.findIndex((l) => l.id === layout) } as CSSProperties}>
      {LAYOUTS.map((l) => <button key={l.id} type="button" aria-pressed={layout === l.id} onClick={() => go({ layout: l.id })}><Icon name={l.id} /><span>{l.name}</span></button>)}
    </div>
  );
}
export function TopBar() {
  const { filter } = useApp();
  return (
    <header className="topbar">
      <button type="button" className="button square only-small" aria-label="Menu" onClick={() => set({ dialog: { kind: 'menu' } })}><Icon name="menu" /></button>
      <label className="filter">
        <Icon name="search" /><span className="unseen">Filter issues</span>
        <input id="filter" type="search" placeholder="Filter: undo, is:todo, area:state, day:1" autoComplete="off" spellCheck={false} maxLength={200} value={filter} onChange={(e) => go({ filter: e.target.value }, true)}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); if (filter) go({ filter: '' }, true); else e.currentTarget.blur(); } if ((e.key === 'Enter' || e.key === 'ArrowDown') && rows().length) { e.preventDefault(); e.currentTarget.blur(); set({ at: rows()[0] }); } }} />
        {!filter && <kbd aria-hidden="true">/</kbd>}
      </label>
      <Switch />
      <button type="button" className="button edge" onClick={() => set({ dialog: { kind: 'command', page: 'all' } })}><span>Commands</span><Keys of="mod+k" /></button>
      <button type="button" className="button main" onClick={() => set({ dialog: { kind: 'new', status: 'todo' } })}><Icon name="plus" /><span>New issue</span></button>
    </header>
  );
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const check = () => setOnline(navigator.onLine);
    addEventListener('online', check); addEventListener('offline', check);
    return () => { removeEventListener('online', check); removeEventListener('offline', check); };
  }, []);
  return online;
}
/** One line above the list that says what is different right now, and what to do about it. */
export function Notice() {
  const { trial, save, lost } = useApp();
  const online = useOnline();
  const edge = trial && EDGES.find((e) => e.id === trial);
  return (
    <>
      {edge && <p className="notice">You are looking at an edge case: {edge.title.charAt(0).toLowerCase() + edge.title.slice(1)}. <a href="./">Back to the plan</a></p>}
      {save === 'memory' && <p className="notice warn" role="status">This browser refuses to save. You can keep working, but closing the tab loses your changes. <button type="button" onClick={download}>Download them</button></p>}
      {lost.length > 0 && <p className="notice warn" role="status">{lost.length} saved records could not be read and were set aside. Everything else is here. <button type="button" onClick={download}>Download all of it</button> <button type="button" onClick={() => set({ lost: [] })}>Hide</button></p>}
      {!online && <p className="notice" role="status">You are offline. Everything still works and stays on this device.</p>}
    </>
  );
}
/** Shown while rows are selected, so that everything the keys do can also be done with a thumb. */
export function Picked() {
  const { picked } = useApp();
  if (!picked.size) return null;
  const page = (name: 'status' | 'priority' | 'area') => () => set({ dialog: { kind: 'command', page: name } });
  return (
    <div className="picked" role="toolbar" aria-label="Selected issues">
      <span className="number">{picked.size} selected</span>
      <button type="button" className="button edge" onClick={() => edit({ status: 'done' })}>Done</button>
      <button type="button" className="button edge" onClick={page('status')}>Status <Keys of="s" /></button>
      <button type="button" className="button edge" onClick={page('priority')}>Priority <Keys of="p" /></button>
      <button type="button" className="button edge" onClick={page('area')}>Area <Keys of="a" /></button>
      <button type="button" className="button edge square" aria-label="Delete selected" onClick={() => remove()}><Icon name="trash" /></button>
      <button type="button" className="button square" aria-label="Clear selection" onClick={() => set({ picked: new Set(), anchor: null })}><Icon name="close" /></button>
    </div>
  );
}
export function Toast() {
  const { toast } = useApp();
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!toast || held) return;
    const timer = setTimeout(() => set({ toast: null }), 6000);
    return () => clearTimeout(timer);
  }, [toast, held]);
  if (!toast) return null;
  return (
    <div className="toast" key={toast.id} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <span>{toast.text}</span>
      {toast.action && <button type="button" className="button edge" onClick={toast.action === 'undo' ? undoLast : redoLast}>{toast.action === 'undo' ? 'Undo' : 'Redo'} <Keys of={toast.action === 'undo' ? 'mod+z' : 'mod+shift+z'} /></button>}
    </div>
  );
}
/** Grey rows in the shape of the list. CSS keeps them invisible for the first 150 ms, so a fast start never flashes. */
export const Skeleton = () => (
  <div className="skeleton" role="status" aria-label="Loading the plan">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--w': `${38 + ((i * 37) % 45)}%` } as CSSProperties} />)}</div>
);
