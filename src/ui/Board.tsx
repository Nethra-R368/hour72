import { memo, useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { drop, pick, rows, set, shown } from '../app/store.ts';
import { keyOf } from '../model/types.ts';
import type { Issue, Status } from '../model/types.ts';
import { AreaChip, IssueLink, spanOf } from './bits.tsx';
import { useApp, useCursor, useGlide } from './hooks.ts';
import { Icon, PriorityIcon, StatusIcon } from './Icons.tsx';

interface CardProps { issue: Issue; at: boolean; tab: boolean; picked: boolean; lifted: boolean }
const Card = memo(function Card({ issue, at, tab, picked, lifted }: CardProps) {
  return (
    <li className="card" data-id={issue.id} data-at={at || undefined} data-picked={picked || undefined} data-lifted={lifted || undefined}>
      <span className="top"><span className="key number">{keyOf(issue)}</span><input type="checkbox" className="tick" checked={picked} onChange={() => pick(issue.id)} tabIndex={-1} aria-label={`Select ${keyOf(issue)}`} /></span>
      <IssueLink issue={issue} tab={tab} />
      <span className="foot"><PriorityIcon priority={issue.priority} /><AreaChip area={issue.area} /><span className="when number">{spanOf(issue)}</span></span>
    </li>
  );
});

interface Drag { id: string; x: number; y: number; width: number; to: Status | null; above: string | null }
const LIFT = 5; // px a mouse has to travel before a click becomes a drag
const HOLD = 280; // ms a finger has to rest first, so that swiping still scrolls

/** Pointer events cover mouse, pen and touch with one piece of code. Escape or a lost pointer puts the card back. */
function useDrag() {
  const [drag, setDrag] = useState<Drag | null>(null);
  const live = useRef<Drag | null>(null);
  const stop = useRef<() => void>(undefined);
  const put = (next: Drag | null) => { live.current = next; setDrag(next); };
  useEffect(() => {
    // Has to be there before the finger lands: a browser decides at the first touch whether a page may stop scrolling.
    const hold = (e: Event) => { if (live.current && e.cancelable) e.preventDefault(); };
    addEventListener('touchmove', hold, { passive: false }); addEventListener('contextmenu', hold);
    return () => { stop.current?.(); removeEventListener('touchmove', hold); removeEventListener('contextmenu', hold); };
  }, []);

  const begin = (e: PointerEvent, id: string) => {
    if (e.button || (e.target as HTMLElement).closest('button, input')) return;
    const card = (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-id="${id}"]`)!;
    const place = card.getBoundingClientRect();
    const [startX, startY, touch] = [e.clientX, e.clientY, e.pointerType === 'touch'];
    const lift = (x: number, y: number) => put({ id, x: place.x + x - startX, y: place.y + y - startY, width: place.width, to: null, above: null });
    const timer = touch ? setTimeout(() => lift(startX, startY), HOLD) : 0;

    const over = (move: globalThis.PointerEvent) => {
      const far = Math.hypot(move.clientX - startX, move.clientY - startY);
      if (!live.current) {
        if (touch) { if (far > LIFT) end(false); return; }
        if (far < LIFT) return;
        lift(move.clientX, move.clientY);
      }
      const column = document.elementsFromPoint(move.clientX, move.clientY).map((el) => el.closest<HTMLElement>('[data-column]')).find(Boolean);
      const below = [...(column?.querySelectorAll<HTMLElement>('.card') ?? [])].filter((el) => el.dataset.id !== id)
        .find((el) => { const r = el.getBoundingClientRect(); return move.clientY < r.y + r.height / 2; });
      put({ ...live.current!, x: place.x + move.clientX - startX, y: place.y + move.clientY - startY, to: (column?.dataset.column as Status) ?? null, above: below?.dataset.id ?? null });
      const board = document.querySelector('.board')!;
      if (move.clientX > innerWidth - 40) board.scrollBy(12, 0); else if (move.clientX < 40) board.scrollBy(-12, 0);
    };
    const end = (dropped: boolean) => {
      clearTimeout(timer);
      stop.current?.();
      const last = live.current;
      if (!last) return;
      // The browser still sends a click after a drag. Without this it would open the issue.
      addEventListener('click', noClick, true);
      setTimeout(() => removeEventListener('click', noClick, true));
      put(null);
      if (dropped && last.to) drop(id, last.to, last.above);
    };
    const noClick = (click: Event) => { click.preventDefault(); click.stopPropagation(); };
    const up = () => end(true);
    const lost = () => end(false);
    const key = (press: KeyboardEvent) => { if (press.key === 'Escape' && live.current) { press.preventDefault(); press.stopPropagation(); end(false); } };
    addEventListener('pointermove', over); addEventListener('pointerup', up); addEventListener('pointercancel', lost);
    addEventListener('keydown', key, true);
    stop.current = () => {
      removeEventListener('pointermove', over); removeEventListener('pointerup', up); removeEventListener('pointercancel', lost);
      removeEventListener('keydown', key, true);
      stop.current = undefined;
    };
  };
  return { drag, begin };
}

export function Board() {
  const { doc, at, picked } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const groups = shown();
  const first = rows()[0];
  const { drag, begin } = useDrag();
  useGlide(box, groups);
  useCursor(groups);
  const card = (id: string, lifted = false) => <Card key={id} issue={doc.issues.get(id)!} at={at === id} tab={!lifted && (at ?? first) === id} picked={picked.has(id)} lifted={lifted} />;
  return (
    <div className="board rows" ref={box} data-dragging={!!drag || undefined}>
      {groups.map((group) => (
        <section key={group.id} data-column={group.id} data-over={drag?.to === group.id || undefined} aria-label={`${group.name}, ${group.ids.length}`}>
          <header>
            <StatusIcon status={group.status!} />
            <h2>{group.name}</h2>
            <span className="number faint">{group.ids.length}</span>
            <button type="button" className="button square" aria-label={`New issue in ${group.name}`} onClick={() => set({ dialog: { kind: 'new', status: group.status! } })}><Icon name="plus" /></button>
          </header>
          <ul onPointerDown={(e) => { const id = (e.target as HTMLElement).closest<HTMLElement>('.card')?.dataset.id; if (id) begin(e, id); }}>
            {group.ids.flatMap((id) => [drag?.to === group.id && drag.above === id && <li key="line" className="line" aria-hidden="true" />, card(id, drag?.id === id)])}
            {drag?.to === group.id && !drag.above && <li key="line" className="line" aria-hidden="true" />}
            {!group.ids.length && !drag && <li className="nothing">Nothing here. <span className="for-keys">Drop a card or press <kbd>C</kbd></span><span className="for-touch">Hold a card to move it here.</span></li>}
          </ul>
        </section>
      ))}
      {drag && (
        <ul className="ghost" aria-hidden="true" style={{ width: drag.width, translate: `${drag.x}px ${drag.y}px` }}>
          <Card issue={doc.issues.get(drag.id)!} at={false} tab={false} picked={false} lifted={false} />
        </ul>
      )}
    </div>
  );
}
