import { useEffect, useRef, useState } from 'react';
import { edit, go, move, opened, remove, show } from '../app/store.ts';
import type { Draft } from '../app/store.ts';
import type { Op } from '../model/ops.ts';
import { keyOf } from '../model/types.ts';
import type { Issue } from '../model/types.ts';
import { Keys } from './bits.tsx';
import { Fields, hourError, titleError } from './Fields.tsx';
import { useApp } from './hooks.ts';
import { Icon } from './Icons.tsx';

const ago = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const when = (at: number) => { const minutes = Math.round((at - Date.now()) / 60e3); return minutes > -1 ? 'just now' : minutes > -60 ? ago.format(minutes, 'minute') : minutes > -1440 ? ago.format(Math.round(minutes / 60), 'hour') : ago.format(Math.round(minutes / 1440), 'day'); };

export function Panel() {
  const { doc } = useApp();
  const issue = opened();
  if (!issue) return null;
  return <Open key={issue.id} issue={issue} past={doc.past.filter((op) => op.changes.some((c) => c.id === issue.id)).slice(-8).reverse()} />;
}
function Open({ issue, past }: { issue: Issue; past: readonly Op[] }) {
  // Typing stays here until it is valid and finished. Only then does it become a change that can be undone.
  const [typed, setTyped] = useState<Partial<Draft>>({});
  const value = { ...issue, ...typed };
  const wrong = titleError(value.title);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const finish = (fields: (keyof Draft)[]) => {
    const patch = Object.fromEntries(fields.filter((f) => f in typed).map((f) => [f, typeof typed[f] === 'string' ? (typed[f] as string).trim() : typed[f]]));
    setTyped((now) => Object.fromEntries(Object.entries(now).filter(([f]) => !fields.includes(f as keyof Draft))));
    edit(patch, [issue.id]);
  };
  const onFields = (patch: Partial<Draft>) => {
    const next = { ...value, ...patch };
    if ('start' in patch || 'hours' in patch) { if (hourError(next.start, next.hours)) return setTyped({ ...typed, ...patch }); setTyped({ ...typed, start: undefined, hours: undefined }); return edit({ start: next.start, hours: next.hours }, [issue.id]); }
    edit(patch, [issue.id]);
  };
  const next = (by: number) => { move(by); show(); };
  return (
    <aside className="panel" aria-label={`Issue ${keyOf(issue)}`}>
      <header>
        <h2 className="number" ref={heading} tabIndex={-1}>{keyOf(issue)}</h2>
        <button type="button" className="button square" aria-label="Previous issue" onClick={() => next(-1)}><Icon name="up" /></button>
        <button type="button" className="button square" aria-label="Next issue" onClick={() => next(1)}><Icon name="down" /></button>
        <button type="button" className="button square" aria-label="Delete issue" onClick={() => remove([issue.id])}><Icon name="trash" /></button>
        <button type="button" className="button square" aria-label="Close" onClick={() => go({ open: null })}><Icon name="close" /></button>
      </header>
      <div className="scroll">
        <textarea className="big" aria-label="Title" rows={1} dir="auto" value={value.title} aria-invalid={!!wrong} aria-describedby="title-error"
          onChange={(e) => setTyped({ ...typed, title: e.target.value.replace(/\n/g, ' ') })}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
          onBlur={() => { if (!wrong) finish(['title']); }} />
        <p id="title-error" className="error" role="alert">{wrong}</p>
        <textarea className="note" aria-label="Note" placeholder="Add a note" dir="auto" rows={2} value={value.note} onChange={(e) => setTyped({ ...typed, note: e.target.value })} onBlur={() => finish(['note'])} />
        <Fields value={{ ...value, start: typed.start === undefined ? issue.start : typed.start, hours: typed.hours === undefined ? issue.hours : typed.hours }} onEdit={onFields} />
        <h3>History</h3>
        <ul className="history">
          {past.map((op) => <li key={op.id}><span>{op.label}</span><time className="faint" dateTime={new Date(op.at).toISOString()}>{when(op.at)}</time></li>)}
          {!past.length && <li className="faint">No changes yet. Each one will be listed here and can be undone with <Keys of="mod+z" /></li>}
        </ul>
      </div>
    </aside>
  );
}
