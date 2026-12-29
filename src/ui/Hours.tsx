import { useRef } from 'react';
import type { CSSProperties } from 'react';
import { go, rows, shown } from '../app/store.ts';
import { DAYS, groupsOf } from '../model/query.ts';
import { NIGHTS } from '../model/seed.ts';
import { areaName } from '../model/types.ts';
import { IssueLink, clock } from './bits.tsx';
import { useApp, useCursor, useGlide } from './hooks.ts';
import { StatusIcon } from './Icons.tsx';

const at = (from: number, to: number) => ({ '--at': from, '--long': to - from }) as CSSProperties;

/** The same issues on a clock. On a phone each day gets the full width, only by changing two numbers in the CSS. */
export function Hours() {
  const { doc, filter, at: cursor } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const groups = shown();
  const first = rows()[0];
  const untimed = groupsOf(doc.issues, filter, 'list').reduce((n, g) => n + g.ids.length, 0) - rows().length;
  useGlide(box, groups);
  useCursor(groups);
  return (
    <div className="hours rows" ref={box}>
      {DAYS.map((day, n) => (
        <section key={day.id} aria-label={day.name} style={{ '--day': day.from } as CSSProperties}>
          <header>
            <h2>{day.name}</h2>
            <span className="faint">{clock(day.from)} to {clock(day.to)}</span>
          </header>
          <div className="track back" aria-hidden="true">
            {NIGHTS.map(([from, to]) => <i key={from} className="night" style={at(from, to)} />)}
            {Array.from({ length: 12 }, (_, i) => i * 6).map((hour) => <i key={hour} className="tick-line" style={at(hour, hour)}><b className="number">{hour}</b></i>)}
          </div>
          <ul>
            {groups[n].ids.map((id) => {
              const issue = doc.issues.get(id)!;
              return (
                <li key={id} className="task" data-id={id} data-at={cursor === id || undefined}>
                  <span className="label"><StatusIcon status={issue.status} label /><IssueLink issue={issue} tab={(cursor ?? first) === id} /></span>
                  <span className="track"><i className="bar" style={{ ...at(issue.start!, issue.start! + issue.hours), background: `var(--a-${issue.area})` }} title={`${areaName(issue.area)}, ${clock(issue.start!)}, ${issue.hours} h`} /></span>
                </li>
              );
            })}
            {!groups[n].ids.length && <li className="nothing">{filter.trim() ? 'Nothing for this day with this filter.' : 'Nothing planned for this day.'}</li>}
          </ul>
        </section>
      ))}
      {untimed > 0 && <p className="untimed">{untimed} more {untimed === 1 ? 'issue is' : 'issues are'} not tied to the clock. <button type="button" onClick={() => go({ layout: 'list' })}>Show the list</button></p>}
    </div>
  );
}
