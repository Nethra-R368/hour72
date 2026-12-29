// Everything the app can do, as plain functions around one state object. React only draws that state.
import { adds, between, commit, edits, emptyDoc, play, redo, removes, undo } from '../model/ops.ts';
import type { Change, Doc, Op } from '../model/ops.ts';
import { groupsOf, settle } from '../model/query.ts';
import type { Group } from '../model/query.ts';
import { many, seed } from '../model/seed.ts';
import { STATUSES, areaName, isIssue, keyOf, priorityName, statusName } from '../model/types.ts';
import type { Issue, Status } from '../model/types.ts';
import { readPlace, writePlace } from './address.ts';
import type { Place } from './address.ts';
import { openDisk, sort } from './disk.ts';
import type { Disk } from './disk.ts';

export type Trial = 'slow' | 'blocked' | 'empty' | 'broken' | 'many';
export type Page = 'all' | 'status' | 'priority' | 'area' | 'edges';
export type Dialog = { kind: 'command'; page: Page } | { kind: 'new'; status: Status } | { kind: 'keys' } | { kind: 'reset' } | { kind: 'menu' };
export type Draft = Pick<Issue, 'title' | 'note' | 'status' | 'priority' | 'area' | 'start' | 'hours'>;

export interface State extends Place {
  ready: boolean;
  save: 'saved' | 'saving' | 'memory';
  trial: Trial | null;
  lost: unknown[];
  doc: Doc;
  at: string | null; // the row the cursor is on
  picked: ReadonlySet<string>;
  anchor: string | null; // where a Shift selection began
  dialog: Dialog | null;
  toast: { id: number; text: string; action: 'undo' | 'redo' | null } | null;
  said: string; // read out by screen readers
}
const none: ReadonlySet<string> = new Set();
let state: State = { layout: 'list', filter: '', open: null, ready: false, save: 'saved', trial: null, lost: [], doc: emptyDoc, at: null, picked: none, anchor: null, dialog: null, toast: null, said: '' };
let disk: Disk | null = null;
let tabs: BroadcastChannel | null = null;
const listeners = new Set<() => void>();
/** The screen puts a function here that notes where every row is, just before rows move. */
export const moments = { before: () => {} };

export const get = () => state;
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export function set(patch: Partial<State>) {
  if (['doc', 'layout', 'filter'].some((k) => k in patch && patch[k as keyof State] !== state[k as keyof State])) moments.before();
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

// ---------- what is on screen ----------
let cache: { issues: unknown; filter: string; layout: string; groups: Group[]; rows: string[] } | null = null;
function drawn() {
  const { doc, filter, layout } = state;
  if (cache?.issues !== doc.issues || cache.filter !== filter || cache.layout !== layout) {
    const groups = groupsOf(doc.issues, filter, layout);
    cache = { issues: doc.issues, filter, layout, groups, rows: groups.flatMap((g) => g.ids) };
  }
  return cache;
}
export const shown = () => drawn().groups;
export const rows = () => drawn().rows;
export const opened = () => (state.open === null ? null : ([...state.doc.issues.values()].find((i) => i.num === state.open) ?? null));
/** What a command acts on: the selection, else the open issue, else the row under the cursor. */
export const targets = (): string[] => (state.picked.size ? [...state.picked] : [opened()?.id ?? state.at].flatMap((id) => (id && state.doc.issues.has(id) ? [id] : [])));
const nameOf = (ids: readonly string[]) => (ids.length === 1 ? keyOf(state.doc.issues.get(ids[0])!) : `${ids.length} issues`);

export function go(place: Partial<Place>, replace = false) {
  const before = rows();
  set(place);
  // An issue opened from a link or with the back button also gets the cursor.
  set({ at: 'open' in place && opened() ? opened()!.id : settle(before, rows(), state.at) });
  const hash = writePlace(state);
  if (typeof history !== 'undefined' && hash !== location.hash) history[replace ? 'replaceState' : 'pushState'](null, '', location.pathname + location.search + hash);
}

// ---------- changing data ----------
let toastId = 0;
export const toast = (text: string, action: 'undo' | 'redo' | null = null) => set({ toast: { id: ++toastId, text, action }, said: text });

/** Every change goes through here: memory first, then the disk, then other tabs. */
export function change(label: string, changes: Change[]) {
  if (!changes.length) return;
  const op: Op = { id: crypto.randomUUID(), at: Date.now(), label, changes };
  put(commit(state.doc, op), changes, 'after');
  toast(label, 'undo');
}
function put(doc: Doc, changes: readonly Change[], way: 'before' | 'after', tell = true) {
  const before = rows();
  set({ doc });
  const after = rows();
  const still = new Set(after);
  set({ at: settle(before, after, state.at), picked: new Set([...state.picked].filter((id) => still.has(id))), ...(state.open !== null && !opened() ? { open: null } : {}) });
  if (!tell) return;
  store(changes.map((c) => c.id));
  tabs?.postMessage({ changes, way });
}
function store(ids: string[]) {
  if (!disk) return;
  set({ save: 'saving' });
  const doc = state.doc;
  disk.save(doc, ids).then(() => { if (state.doc === doc) set({ save: 'saved' }); }, () => { disk = null; set({ save: 'memory' }); });
}
function step(turn: typeof undo, way: 'before' | 'after', words: string, action: 'undo' | 'redo') {
  const { doc, op } = turn(state.doc);
  if (!op) return toast(`Nothing to ${words.toLowerCase()}`);
  put(doc, op.changes, way);
  // Put the person back where the change was: the same rows selected, the cursor on the first of them.
  const back = op.changes.map((c) => c.id).filter((id) => rows().includes(id));
  if (back.length) set({ at: back[0], picked: back.length > 1 ? new Set(back) : none });
  toast(`${words}: ${op.label}`, action);
}
export const undoLast = () => step(undo, 'before', 'Undo', 'redo');
export const redoLast = () => step(redo, 'after', 'Redo', 'undo');

const wordsFor = (patch: Partial<Issue>) =>
  patch.status ? statusName(patch.status) : patch.area ? areaName(patch.area) : patch.priority !== undefined ? priorityName(patch.priority)
    : patch.start !== undefined ? (patch.start === null ? 'no fixed hour' : `hour ${patch.start}`) : patch.hours ? `${patch.hours} h long` : patch.title !== undefined ? 'new title' : 'new note';
export const edit = (patch: Partial<Issue>, ids = targets()) => change(`${nameOf(ids)}: ${wordsFor(patch)}`, edits(state.doc.issues, ids, patch));
export const remove = (ids = targets()) => { if (ids.length) change(`${nameOf(ids)} deleted`, removes(state.doc.issues, ids)); };
export function create(draft: Draft): Issue {
  const all = [...state.doc.issues.values()];
  const issue: Issue = { ...draft, title: draft.title.trim(), id: crypto.randomUUID(), num: Math.max(0, ...all.map((i) => i.num)) + 1, order: Math.max(0, ...all.map((i) => i.order)) + 1 };
  change(`${keyOf(issue)} created`, adds(issue));
  if (rows().includes(issue.id)) set({ at: issue.id });
  return issue;
}
/** Drop an issue into a column, above another issue or at the end. */
export function drop(id: string, status: Status, above: string | null) {
  const column = groupsOf(state.doc.issues, '', 'board').find((g) => g.status === status)!.ids.filter((x) => x !== id);
  const place = above ? column.indexOf(above) : column.length;
  const order = between(state.doc.issues.get(column[place - 1])?.order, state.doc.issues.get(column[place])?.order);
  const changes = edits(state.doc.issues, [id], { status, order });
  if (changes.length) change(changes[0].after!.status ? `${nameOf([id])}: ${statusName(status)}` : `${nameOf([id])} moved`, changes);
}
/** Shift + left or right: the next column on the board, one hour on the clock. */
export function nudge(by: 1 | -1) {
  const [id] = targets();
  const issue = state.doc.issues.get(id);
  if (!issue) return;
  if (state.layout === 'hours') return edit({ start: Math.min(72 - issue.hours, Math.max(0, (issue.start ?? 0) + by)) }, [id]);
  const next = STATUSES[STATUSES.findIndex((s) => s.id === issue.status) + by];
  if (next) edit({ status: next.id });
}
/** Alt + up or down: one place further inside its own group. */
export function shift(by: 1 | -1) {
  const [id] = targets();
  const group = shown().find((g) => g.status && g.ids.includes(id));
  if (!group) return;
  const place = group.ids.indexOf(id) + by;
  if (place >= 0 && place < group.ids.length) drop(id, group.status!, group.ids[by > 0 ? place + 1 : place] ?? null);
}
export function reset() {
  const fresh = seed();
  const gone = [...state.doc.issues.keys()].filter((id) => !fresh.some((i) => i.id === id));
  const changes = fresh.flatMap((i) => (state.doc.issues.has(i.id) ? edits(state.doc.issues, [i.id], i) : adds(i)));
  change('Plan put back', [...removes(state.doc.issues, gone), ...changes]);
}

// ---------- moving around ----------
export function move(by: number, stretch = false) {
  const all = rows();
  if (!all.length) return;
  const from = state.at === null ? (by > 0 ? -1 : all.length) : all.indexOf(state.at);
  const at = all[Math.min(all.length - 1, Math.max(0, from + by))];
  if (!stretch) return set({ at, anchor: null });
  const anchor = state.anchor ?? state.at ?? at;
  const [a, b] = [all.indexOf(anchor), all.indexOf(at)].sort((x, y) => x - y);
  set({ at, anchor, picked: new Set(all.slice(a, b + 1)), said: `${b - a + 1} selected` });
}
/** Left and right on the board: the card at the same height in the next column that has cards. */
export function sideways(by: 1 | -1) {
  if (state.layout !== 'board') return;
  const columns = shown().filter((g) => g.ids.length);
  const here = columns.findIndex((g) => g.ids.includes(state.at ?? ''));
  const next = columns[here < 0 ? 0 : here + by];
  if (next) set({ at: next.ids[Math.min(next.ids.length - 1, Math.max(0, columns[here]?.ids.indexOf(state.at!) ?? 0))], anchor: null });
}
export function pick(id = state.at) {
  if (!id) return;
  const picked = new Set(state.picked);
  if (!picked.delete(id)) picked.add(id);
  set({ picked, at: id, anchor: null, said: picked.size ? `${picked.size} selected` : 'Nothing selected' });
}
export const pickAll = () => set({ picked: new Set(rows()), said: `${rows().length} selected` });
export const show = (id = state.at) => { const issue = id && state.doc.issues.get(id); if (issue) { set({ at: id }); go({ open: issue.num }); } };
/** Escape takes away one layer at a time: the panel, then the selection, then the filter. */
export function back() {
  if (state.open !== null) go({ open: null });
  else if (state.picked.size) set({ picked: none, anchor: null, said: 'Nothing selected' });
  else if (state.filter) go({ filter: '' });
}

// ---------- start ----------
const TRIALS: Record<Trial, true> = { slow: true, blocked: true, empty: true, broken: true, many: true };
export async function start() {
  const wanted = new URLSearchParams(location.search).get('try') as Trial | null;
  const trial = wanted && Object.hasOwn(TRIALS, wanted) ? wanted : null;
  set({ trial, ...readPlace(location.hash) });
  addEventListener('popstate', () => go(readPlace(location.hash), true));

  const begin = (issues: Issue[], more: Partial<State> = {}) => {
    set({ doc: { ...emptyDoc, issues: new Map(issues.map((i) => [i.id, i])) }, ready: true, ...more });
    set({ at: opened()?.id ?? null });
  };
  if (trial === 'empty') return begin([]);
  if (trial === 'many') return begin(many());
  if (trial === 'broken') { const { issues, lost } = sort([...seed(), { id: 'x1', title: 'Half a record' }, 'not a record at all', { ...seed()[0], id: 'x2', status: 'lost' }]); return begin(issues, { lost }); }
  try {
    if (trial === 'blocked') throw new Error('blocked on purpose');
    if (trial === 'slow') await new Promise((ok) => setTimeout(ok, 2500));
    disk = await openDisk();
    const saved = await disk.load();
    if (saved) begin(saved.issues, { doc: { issues: new Map(saved.issues.map((i) => [i.id, i])), past: saved.past, future: saved.future }, lost: saved.lost });
    else { begin(seed()); store([...state.doc.issues.keys()]); }
    tabs = new BroadcastChannel('hour72');
    tabs.onmessage = ({ data }: MessageEvent<{ changes: Change[]; way: 'before' | 'after' }>) => put({ ...state.doc, issues: play(state.doc.issues, data.changes, data.way) }, data.changes, data.way, false);
  } catch {
    disk = null;
    begin(seed(), { save: 'memory' });
  }
}
export const asFile = () => JSON.stringify({ app: 'Hour 72', issues: [...state.doc.issues.values()].filter(isIssue), setAside: state.lost }, null, 2);
