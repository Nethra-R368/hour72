import { useEffect } from 'react';
import { onKey } from './app/commands.ts';
import { go, set, start } from './app/store.ts';
import { groupsOf } from './model/query.ts';
import { Board } from './ui/Board.tsx';
import { Dialogs } from './ui/Dialogs.tsx';
import { useApp } from './ui/hooks.ts';
import { Hours } from './ui/Hours.tsx';
import { List } from './ui/List.tsx';
import { Nav } from './ui/Nav.tsx';
import { Panel } from './ui/Panel.tsx';
import { Notice, Picked, Skeleton, Toast, TopBar } from './ui/Top.tsx';

const SCREENS = { list: List, board: Board, hours: Hours };

export function App() {
  const { ready, layout, filter, doc, open, said } = useApp();
  useEffect(() => {
    void start();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  const Screen = SCREENS[layout];
  const filtered = !!filter.trim() && doc.issues.size > 0;
  const some = groupsOf(doc.issues, filter, 'list').length > 0 || (layout === 'board' && !filtered);
  return (
    <div className="app" data-open={open !== null || undefined}>
      <div className="side"><Nav /></div>
      <main>
        <TopBar />
        <Notice />
        {!ready ? <Skeleton /> : some ? <Screen /> : <Empty filtered={filtered} />}
      </main>
      <Panel />
      <Picked />
      <Toast />
      <Dialogs />
      <div className="unseen" aria-live="polite">{said}</div>
    </div>
  );
}
/** An empty project and a filter without results are two different situations with two different ways out. */
function Empty({ filtered }: { filtered: boolean }) {
  const { filter } = useApp();
  return (
    <div className="empty">
      <h2>{filtered ? <>Nothing matches “{filter.trim()}”</> : 'No issues yet'}</h2>
      <p>{filtered ? 'The issues are still there, only hidden by the filter.' : 'Write down the first thing that has to be done.'}</p>
      {filtered ? <button type="button" className="button main" onClick={() => go({ filter: '' })}>Clear the filter</button>
        : <button type="button" className="button main" onClick={() => set({ dialog: { kind: 'new', status: 'todo' } })}>New issue</button>}
    </div>
  );
}
