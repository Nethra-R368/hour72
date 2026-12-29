import { memo, useRef } from 'react';
import { pick, rows, set, shown } from '../app/store.ts';
import { keyOf, statusName } from '../model/types.ts';
import type { Issue } from '../model/types.ts';
import { AreaChip, IssueLink, ask, spanOf } from './bits.tsx';
import { useApp, useCursor, useGlide } from './hooks.ts';
import { Icon, PriorityIcon, StatusIcon } from './Icons.tsx';

const Row = memo(function Row({ issue, at, tab, picked }: { issue: Issue; at: boolean; tab: boolean; picked: boolean }) {
  return (
    <li className="row" data-id={issue.id} data-at={at || undefined} data-picked={picked || undefined}>
      <input type="checkbox" className="tick" checked={picked} onChange={() => pick(issue.id)} tabIndex={-1} aria-label={`Select ${keyOf(issue)}`} />
      <PriorityIcon priority={issue.priority} />
      <span className="key number">{keyOf(issue)}</span>
      <button type="button" className="status" tabIndex={-1} aria-label={`Status of ${keyOf(issue)}: ${statusName(issue.status)}. Change it`} onClick={() => ask('status', issue.id)}><StatusIcon status={issue.status} /></button>
      <IssueLink issue={issue} tab={tab} />
      <AreaChip area={issue.area} />
      <span className="when number">{spanOf(issue)}</span>
    </li>
  );
});

export function List() {
  const { doc, at, picked } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const groups = shown();
  const first = rows()[0];
  useGlide(box, groups);
  useCursor(groups);
  return (
    <div className="list rows" ref={box}>
      {groups.map((group) => (
        <section key={group.id} aria-label={`${group.name}, ${group.ids.length}`}>
          <header>
            <StatusIcon status={group.status!} />
            <h2>{group.name}</h2>
            <span className="number faint">{group.ids.length}</span>
            <span className="number faint sum">{group.ids.reduce((n, id) => n + doc.issues.get(id)!.hours, 0)} h</span>
            <button type="button" className="button square" aria-label={`New issue in ${group.name}`} onClick={() => set({ dialog: { kind: 'new', status: group.status! } })}><Icon name="plus" /></button>
          </header>
          <ul>
            {group.ids.map((id) => <Row key={id} issue={doc.issues.get(id)!} at={at === id} tab={(at ?? first) === id} picked={picked.has(id)} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}
