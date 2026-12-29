import { COMMANDS } from '../app/commands.ts';
import { go, set } from '../app/store.ts';
import { DAYS, groupsOf } from '../model/query.ts';
import { AREAS } from '../model/types.ts';
import { Dot, Keys } from './bits.tsx';
import { useApp } from './hooks.ts';
import { Icon, Mark, StatusIcon } from './Icons.tsx';

const VIEWS = [{ name: 'All work', filter: '' }, ...DAYS.map((d) => ({ name: d.name, filter: `day:${d.id}` })), { name: 'Done for round 1', filter: 'is:done' }, { name: 'If time is left', filter: 'is:backlog' }];
/** The commands people need when they have no keyboard, or do not know the keys yet. */
const TOOLS = ([['undo', 'undo'], ['menu', 'command'], ['keys', 'keys']] as const).map(([id, icon]) => ({ icon, command: COMMANDS.find((c) => c.id === id)! }));
const SAVED = { saved: 'Saved on this device', saving: 'Saving…', memory: 'Not saved: only in this tab' };

export function Nav() {
  const { doc, filter, layout, save, trial, ready } = useApp();
  const link = (name: string, to: string, icon: React.ReactNode) => {
    const found = groupsOf(doc.issues, to, 'list').flatMap((g) => g.ids);
    return (
      <li key={name}>
        <a href={`#/${layout}${to ? `?f=${to}` : ''}`} aria-current={filter === to ? 'page' : undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go({ filter: to }); }}>
          {icon}<span>{name}</span><span className="number faint">{ready ? found.length : ''}</span>
        </a>
      </li>
    );
  };
  return (
    <nav aria-label="Views">
      <h1><Mark />Hour 72</h1>
      <ul>{VIEWS.map((v) => link(v.name, v.filter, <StatusIcon status={v.filter === 'is:done' ? 'done' : v.filter === 'is:backlog' ? 'backlog' : v.filter ? 'doing' : 'todo'} />))}</ul>
      <h2>Areas</h2>
      <ul>{AREAS.map((a) => link(a.name, `area:${a.id}`, <Dot area={a.id} />))}</ul>
      <h2>Project</h2>
      <ul>{TOOLS.map(({ icon, command }) => <li key={icon} className={`tool-${icon}`}><button type="button" onClick={() => { set({ dialog: null }); command.run(); }}><Icon name={icon} /><span>{command.title}</span><Keys of={command.keys![0]} /></button></li>)}</ul>
      <footer>
        <p role="status">{trial && trial !== 'slow' && trial !== 'blocked' ? 'Trial data, nothing is saved' : SAVED[save]}</p>
        <p>A clean-room study for <a href="https://hax.baby/clone">Clone Hackathon</a>, round 1. Not connected to Linear. Built with Claude Code.</p>
        <p><a href="https://github.com/Nethra-R368/hour72">Code and how it works</a></p>
      </footer>
    </nav>
  );
}
