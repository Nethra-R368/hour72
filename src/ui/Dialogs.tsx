import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { COMMANDS, choices, keyNames } from '../app/commands.ts';
import type { Command } from '../app/commands.ts';
import { create, get, reset, set, show, targets, toast } from '../app/store.ts';
import type { Draft, Page } from '../app/store.ts';
import { fuzzy } from '../model/fuzzy.ts';
import { keyOf } from '../model/types.ts';
import type { Area, Priority, Status } from '../model/types.ts';
import { Dot, Keys } from './bits.tsx';
import { Fields, LONGEST, hourError, titleError } from './Fields.tsx';
import { useApp, useDialog } from './hooks.ts';
import { Icon, PriorityIcon, StatusIcon } from './Icons.tsx';
import { Nav } from './Nav.tsx';

export function Dialogs() {
  const { dialog } = useApp();
  if (dialog?.kind === 'command') return <CommandMenu key={dialog.page} page={dialog.page} />;
  if (dialog?.kind === 'new') return <NewIssue status={dialog.status} />;
  if (dialog?.kind === 'keys') return <KeySheet />;
  if (dialog?.kind === 'reset') return <Reset />;
  if (dialog?.kind === 'menu') return <Drawer />;
  return null;
}

// ---------- command menu ----------
interface Line { id: string; title: string; group: string; keys?: string; icon?: React.ReactNode; stays?: boolean; now?: boolean; run(): void }
const PAGE_NAMES: Record<Page, string> = { all: '', status: 'Set status', priority: 'Set priority', area: 'Set area', edges: 'Show an edge case' };

function linesFor(page: Page, about: string): Line[] {
  if (page !== 'all') {
    // The value that all of them have now is ticked and under the cursor.
    const values = new Set(page === 'edges' ? [] : targets().map((id) => String(get().doc.issues.get(id)![page])));
    return choices(page).map((c) => ({ ...c, now: values.size === 1 && values.has(c.id), group: page === 'edges' ? 'Edge cases' : about, icon: page === 'status' ? <StatusIcon status={c.id as Status} /> : page === 'priority' ? <PriorityIcon priority={Number(c.id) as Priority} /> : page === 'area' ? <Dot area={c.id as Area} /> : undefined }));
  }
  const usable = (c: Command) => !c.onlyKeys && (!c.needsIssue || targets().length > 0);
  const commands = COMMANDS.filter(usable).map((c) => ({ id: c.id, title: c.page ? `${c.title}…` : c.title, group: c.needsIssue ? about : c.group, keys: c.keys?.[0], stays: !!c.page, run: c.run }));
  const issues = [...get().doc.issues.values()].map((i) => ({ id: i.id, title: `${keyOf(i)} ${i.title}`, group: 'Go to issue', icon: <StatusIcon status={i.status} />, run: () => show(i.id) }));
  return [...commands, ...issues];
}
function Marked({ text, at }: { text: string; at: number[] }) {
  if (!at.length) return text;
  const marks = new Set(at);
  return [...text].map((letter, i) => (marks.has(i) ? <b key={i}>{letter}</b> : letter));
}
function CommandMenu({ page }: { page: Page }) {
  const dialog = useDialog();
  const [query, setQuery] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const ids = targets();
  const about = ids.length === 1 ? keyOf(get().doc.issues.get(ids[0])!) : `${ids.length} selected issues`;
  const all = useMemo(() => linesFor(page, about), [page, about]);
  const [at, setAt] = useState(() => Math.max(0, all.findIndex((line) => line.now)));
  const digits = page !== 'all' && !query; // S and then 5 is "done", without looking
  const found = useMemo(() => {
    const hits = all.map((line) => ({ line, hit: fuzzy(query, line.title) })).filter((x) => x.hit !== null);
    if (query.trim()) hits.sort((a, b) => b.hit!.score - a.hit!.score);
    else if (page === 'all') return hits.filter((x) => x.line.group !== 'Go to issue');
    return hits.slice(0, 40);
  }, [all, query, page]);
  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [at, found]);

  const run = (line?: Line) => { if (!line) return; if (!line.stays) set({ dialog: null }); line.run(); };
  const onKeyDown = (e: KeyboardEvent) => {
    const jump = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: found.length - 1 }[e.key];
    if (jump !== undefined && found.length) { e.preventDefault(); setAt((jump + found.length) % found.length); }
    if (e.key === 'Enter') { e.preventDefault(); run(found[at]?.line); }
    if (digits && /^[1-9]$/.test(e.key) && found[Number(e.key) - 1]) { e.preventDefault(); run(found[Number(e.key) - 1].line); }
    if (e.key === 'Backspace' && !query && page !== 'all') { e.preventDefault(); set({ dialog: { kind: 'command', page: 'all' } }); }
    if (e.key === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); set({ dialog: null }); }
  };
  return (
    <dialog {...dialog} className="command" aria-label="Command menu">
      <div className="ask">
        {page !== 'all' && <span className="chip">{PAGE_NAMES[page]}</span>}
        <input autoFocus role="combobox" aria-expanded="true" aria-controls="lines" aria-activedescendant={found[at] ? `line-${at}` : undefined} aria-label={PAGE_NAMES[page] || 'Command or issue'}
          placeholder={page === 'all' ? 'Type a command or an issue' : 'Choose'} value={query} onChange={(e) => { setQuery(e.target.value); setAt(0); }} onKeyDown={onKeyDown} />
      </div>
      <ul id="lines" role="listbox" aria-label="Results" ref={list}>
        {found.map(({ line, hit }, i) => (
          <li key={line.group + line.id} role="presentation">
            {!query && found[i - 1]?.line.group !== line.group && <p className="group">{line.group}</p>}
            <div id={`line-${i}`} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onClick={() => run(line)}>
              {line.icon}<span className="text"><Marked text={line.title} at={hit!.at} /></span>{line.now && <><Icon name="check" /><span className="unseen">, now</span></>}{digits && i < 9 ? <kbd aria-hidden="true">{i + 1}</kbd> : line.keys && <Keys of={line.keys} />}
            </div>
          </li>
        ))}
        {!found.length && <li className="nothing">Nothing matches “{query}”. Try “board”, “undo” or a word from a title.</li>}
      </ul>
    </dialog>
  );
}

// ---------- new issue ----------
const EMPTY: Draft = { title: '', note: '', status: 'todo', priority: 0, area: 'layout', start: null, hours: 1 };
let kept: Draft | null = null; // closing the dialog never throws away what was typed

function NewIssue({ status }: { status: Status }) {
  const dialog = useDialog();
  const [draft, setDraft] = useState<Draft>(() => kept ?? { ...EMPTY, status });
  const [tried, setTried] = useState(false);
  const title = useRef<HTMLTextAreaElement>(null);
  const wrong = tried ? titleError(draft.title) : '';
  const written = !!(draft.title.trim() || draft.note.trim());
  useEffect(() => { kept = written ? draft : null; }, [draft, written]);
  const save = (e?: FormEvent) => {
    e?.preventDefault();
    setTried(true);
    if (titleError(draft.title)) return title.current?.focus();
    if (hourError(draft.start, draft.hours)) return document.querySelector<HTMLElement>('dialog [aria-invalid=true]')?.focus();
    kept = null;
    set({ dialog: null });
    const issue = create(draft);
    if (get().filter && !document.getElementById(`row-${issue.id}`)) toast(`${keyOf(issue)} created, hidden by the filter`, 'undo');
  };
  return (
    <dialog {...dialog} className="sheet" aria-label="New issue">
      <form onSubmit={save} noValidate onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(); }}>
        <textarea autoFocus ref={title} className="big" aria-label="Title" placeholder="What has to be done?" dir="auto" rows={1} value={draft.title} aria-invalid={!!wrong} aria-describedby="new-error"
          onChange={(e) => setDraft({ ...draft, title: e.target.value.replace(/\n/g, ' ') })} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); save(); } }} />
        <p id="new-error" className="error" role="alert">{wrong || (draft.title.length > LONGEST - 20 ? `${LONGEST - draft.title.trim().length} letters left` : '')}</p>
        <textarea className="note" aria-label="Note" placeholder="Add a note" dir="auto" rows={3} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
        <Fields value={draft} onEdit={(patch) => setDraft({ ...draft, ...patch })} />
        <footer>
          <span className="faint">{written ? 'Draft kept if you close this' : ''}</span>
          <button type="button" className="button" onClick={() => set({ dialog: null })}>Close</button>
          <button type="submit" className="button main">Create issue</button>
        </footer>
      </form>
    </dialog>
  );
}

// ---------- the smaller ones ----------
function KeySheet() {
  const dialog = useDialog();
  const groups = ['Issue', 'Moving around', 'View', 'Project'] as const;
  return (
    <dialog {...dialog} className="sheet wide" aria-labelledby="keys-title">
      <header><h2 id="keys-title">Keyboard shortcuts</h2><button type="button" className="button square" aria-label="Close" onClick={() => set({ dialog: null })}><Icon name="close" /></button></header>
      <div className="columns">
        {groups.map((group) => (
          <section key={group}><h3>{group}</h3>
            <dl>{COMMANDS.filter((c) => c.group === group && c.keys).map((c) => <div key={c.id}><dt>{c.title}</dt><dd>{c.keys!.map((key, i) => <span key={key}>{i > 0 && ' or '}<Keys of={key} /><span className="unseen">{keyNames(key).join(' ')}</span></span>)}</dd></div>)}</dl>
          </section>
        ))}
      </div>
    </dialog>
  );
}
function Reset() {
  const dialog = useDialog();
  return (
    <dialog {...dialog} className="sheet small" aria-labelledby="reset-title">
      <h2 id="reset-title">Put the original plan back?</h2>
      <p>Your own issues and edits go away. If that was a mistake, <Keys of="mod+z" /> brings all of them back.</p>
      <footer>
        <button type="button" className="button" autoFocus onClick={() => set({ dialog: null })}>Keep mine</button>
        <button type="button" className="button main" onClick={() => { set({ dialog: null }); reset(); }}>Put the plan back</button>
      </footer>
    </dialog>
  );
}
function Drawer() {
  const dialog = useDialog();
  return <dialog {...dialog} className="drawer" aria-label="Menu" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) set({ dialog: null }); }}><Nav /></dialog>;
}
