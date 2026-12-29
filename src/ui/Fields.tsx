// The fields of an issue, shared by the "new issue" dialog and the panel, with one set of rules for what is allowed.
import type { Draft } from '../app/store.ts';
import { AREAS, PRIORITIES, STATUSES } from '../model/types.ts';
import type { Area, Issue, Priority, Status } from '../model/types.ts';
import { clock } from './bits.tsx';

export const LONGEST = 160;
export const titleError = (title: string) => (!title.trim() ? 'Give it a title first.' : title.trim().length > LONGEST ? `${title.trim().length - LONGEST} letters too long.` : '');
export const hourError = (start: number | null, hours: number) =>
  start !== null && (!Number.isInteger(start) || start < 0 || start > 71) ? 'Start between hour 0 and 71, or leave it empty.'
    : !Number.isInteger(hours) || hours < 1 || hours > 72 ? 'At least 1 hour.'
    : start !== null && start + hours > 72 ? `Ends ${start + hours - 72} h after the finale.` : '';

const Choice = <T extends string | number>({ name, value, options, onPick }: { name: string; value: T; options: readonly { id: T; name: string }[]; onPick(value: T): void }) => (
  <label className="pair"><span>{name}</span>
    <select className="field" value={value} onChange={(e) => onPick(options.find((o) => String(o.id) === e.target.value)!.id)}>
      {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  </label>
);
export function Fields({ value, onEdit }: { value: Draft | Issue; onEdit(patch: Partial<Draft>): void }) {
  const wrong = hourError(value.start, value.hours);
  const number = (text: string) => (text.trim() === '' ? null : Number(text));
  return (
    <div className="fields">
      <Choice<Status> name="Status" value={value.status} options={STATUSES} onPick={(status) => onEdit({ status })} />
      <Choice<Priority> name="Priority" value={value.priority} options={PRIORITIES} onPick={(priority) => onEdit({ priority })} />
      <Choice<Area> name="Area" value={value.area} options={AREAS} onPick={(area) => onEdit({ area })} />
      <div className="pair"><span>Hours</span>
        <span className="hour-fields">
          <input className="field number" inputMode="numeric" aria-label="Starts at hour" placeholder="–" value={value.start ?? ''} aria-invalid={!!wrong} aria-describedby="hour-error" onChange={(e) => onEdit({ start: number(e.target.value) })} />
          <span className="faint">for</span>
          <input className="field number" inputMode="numeric" aria-label="Length in hours" value={Number.isNaN(value.hours) ? '' : value.hours} aria-invalid={!!wrong} aria-describedby="hour-error" onChange={(e) => onEdit({ hours: number(e.target.value) ?? NaN })} />
          <span className="faint">h</span>
        </span>
      </div>
      <p id="hour-error" className={wrong ? 'error' : 'hint'} role={wrong ? 'alert' : undefined}>{wrong || (value.start === null ? 'Not tied to the clock' : `${clock(value.start)} to ${clock(value.start + value.hours)}`)}</p>
    </div>
  );
}
