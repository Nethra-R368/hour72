// All icons are drawn here, on a 16 px grid. A status is told by shape as well as colour.
import type { Priority, Status } from '../model/types.ts';
import { priorityName, statusName } from '../model/types.ts';

const PIE: Partial<Record<Status, number>> = { doing: 50, review: 75 };
export function StatusIcon({ status, label = false }: { status: Status; label?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" role={label ? 'img' : undefined} aria-hidden={!label} aria-label={label ? statusName(status) : undefined} style={{ color: `var(--s-${status})` }}>
      {status === 'done' ? (
        <><circle cx="8" cy="8" r="7" fill="currentColor" /><path d="m5 8.2 2.1 2.1L11 6.2" fill="none" stroke="var(--surface)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></>
      ) : (
        <>
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={status === 'backlog' ? '2.2 2.4' : undefined} />
          {PIE[status] && <circle cx="8" cy="8" r="2" fill="none" stroke="currentColor" strokeWidth="4" pathLength="100" strokeDasharray={`${PIE[status]} 100`} transform="rotate(-90 8 8)" />}
        </>
      )}
    </svg>
  );
}
export function PriorityIcon({ priority }: { priority: Priority }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label={priorityName(priority)}>
      {priority === 4 ? <><rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="var(--ink-soft)" /><path d="M8 4.5v4.2M8 11.2v.1" stroke="var(--surface)" strokeWidth="1.8" strokeLinecap="round" /></>
        : priority === 0 ? <path d="M3 8h2.4M6.8 8h2.4M10.6 8H13" stroke="var(--ink-faint)" strokeWidth="1.6" strokeLinecap="round" />
        : [1, 2, 3].map((n) => <rect key={n} x={n * 4.2 - 2} y={11.6 - n * 2.9} width="2.8" height={n * 2.9 + 1.6} rx="1" fill="var(--ink-soft)" opacity={n <= priority ? 1 : .28} />)}
    </svg>
  );
}
const LINES = {
  list: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11',
  board: 'M3.5 3v10M8 3v6.5M12.5 3v8',
  hours: 'M2.5 4.5h5M5.5 8h6M9 11.5h4.5',
  plus: 'M8 3.5v9M3.5 8h9',
  close: 'm4 4 8 8M12 4l-8 8',
  search: 'M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM10.3 10.3l3.2 3.2',
  menu: 'M2.5 5h11M2.5 11h11',
  trash: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5',
  command: 'M3 4.5 6.5 8 3 11.5M8 12h5',
  check: 'm3.5 8.3 3 3 6-6.6',
  undo: 'M3 6h6.5a3.5 3.5 0 0 1 0 7H6M3 6l3-3M3 6l3 3',
  keys: 'M2 4.5h12v7H2zM4.7 7.1h.1M8 7.1h.1M11.3 7.1h.1M5.5 9.3h5',
  up: 'm4 10 4-4 4 4',
  down: 'm4 6 4 4 4-4',
};
export const Icon = ({ name }: { name: keyof typeof LINES }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={LINES[name]} /></svg>
);
/** The mark: a clock ring with its last quarter still open. */
export const Mark = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" strokeWidth="2.5" aria-hidden="true"><circle cx="10" cy="10" r="7" stroke="var(--line-strong)" /><path d="M10 3a7 7 0 1 1-7 7" stroke="var(--s-doing)" strokeLinecap="round" /></svg>
);
