// Small pieces used on more than one screen.
import { keyNames } from '../app/commands.ts';
import { get, set, show } from '../app/store.ts';
import type { Page } from '../app/store.ts';
import { KICKOFF } from '../model/seed.ts';
import { areaName } from '../model/types.ts';
import type { Area, Issue } from '../model/types.ts';

export const Keys = ({ of }: { of: string }) => <span className="keys" aria-hidden="true">{keyNames(of).map((k) => <kbd key={k}>{k}</kbd>)}</span>;
export const Dot = ({ area }: { area: Area }) => <i className="dot" style={{ background: `var(--a-${area})` }} />;
export const AreaChip = ({ area }: { area: Area }) => <span className="chip"><Dot area={area} />{areaName(area)}</span>;

const time = new Intl.DateTimeFormat('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
/** Hour 27 as a clock in India would show it: "Mon 20:17". */
export const clock = (hour: number) => time.format(KICKOFF + hour * 3600e3).replace(',', '');
export const spanOf = (issue: Issue) => (issue.start === null ? `${issue.hours} h` : `${issue.start}–${issue.start + issue.hours} h`);

/** Opens the choices for one issue from the mouse, without touching a selection it is part of. */
export function ask(page: Page, id: string) {
  set({ at: id, picked: get().picked.has(id) ? get().picked : new Set(), dialog: { kind: 'command', page } });
}
/** A real link, so it can be copied, opened in a new tab and read out. The app takes over plain clicks only. */
export function IssueLink({ issue, tab }: { issue: Issue; tab: boolean }) {
  return (
    <a id={`row-${issue.id}`} className="name" href={`#/${get().layout}/${issue.num}`} tabIndex={tab ? 0 : -1} draggable={false} dir="auto"
      onFocus={() => { if (get().at !== issue.id) set({ at: issue.id }); }}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        show(issue.id);
      }}>{issue.title}</a>
  );
}
