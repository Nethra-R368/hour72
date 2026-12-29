// The one way to change data. An operation keeps what each touched field was before and is after,
// so undo, redo, the history in the panel, saving and other open tabs all read the same list.
import type { Issue } from './types.ts';

export interface Change {
  id: string;
  before: Partial<Issue> | null; // null: the issue did not exist
  after: Partial<Issue> | null; // null: the issue was deleted
}
export interface Op {
  id: string;
  at: number;
  label: string;
  changes: readonly Change[];
}
export type Issues = ReadonlyMap<string, Issue>;
export interface Doc {
  issues: Issues;
  past: readonly Op[];
  future: readonly Op[];
}

export const KEEP = 200; // operations kept for undo and history
export const emptyDoc: Doc = { issues: new Map(), past: [], future: [] };

/** Plays changes forward ("after") or backward ("before"). Only the named fields are written, so newer edits to other fields stay. */
export function play(issues: Issues, changes: readonly Change[], way: 'before' | 'after'): Issues {
  const next = new Map(issues);
  for (const change of changes) {
    const fields = change[way];
    const now = next.get(change.id);
    if (fields === null) next.delete(change.id);
    else if (now) next.set(change.id, { ...now, ...fields });
    else if (change[way === 'after' ? 'before' : 'after'] === null) next.set(change.id, fields as Issue);
  }
  return next;
}

export function commit(doc: Doc, op: Op): Doc {
  if (!op.changes.length) return doc;
  return { issues: play(doc.issues, op.changes, 'after'), past: [...doc.past, op].slice(-KEEP), future: [] };
}
export function undo(doc: Doc): { doc: Doc; op: Op | null } {
  const op = doc.past.at(-1);
  if (!op) return { doc, op: null };
  return { doc: { issues: play(doc.issues, op.changes, 'before'), past: doc.past.slice(0, -1), future: [...doc.future, op] }, op };
}
export function redo(doc: Doc): { doc: Doc; op: Op | null } {
  const op = doc.future.at(-1);
  if (!op) return { doc, op: null };
  return { doc: { issues: play(doc.issues, op.changes, 'after'), past: [...doc.past, op], future: doc.future.slice(0, -1) }, op };
}

/** Changes that give every listed issue these values. Issues that already have them are left out, so nothing empty lands in the undo list. */
export function edits(issues: Issues, ids: Iterable<string>, patch: Partial<Issue>): Change[] {
  const out: Change[] = [];
  for (const id of ids) {
    const now = issues.get(id);
    if (!now) continue;
    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};
    for (const [field, value] of Object.entries(patch)) {
      if (now[field as keyof Issue] === value) continue;
      before[field] = now[field as keyof Issue];
      after[field] = value;
    }
    if (Object.keys(after).length) out.push({ id, before: before as Partial<Issue>, after: after as Partial<Issue> });
  }
  return out;
}
export const adds = (issue: Issue): Change[] => [{ id: issue.id, before: null, after: issue }];
export const removes = (issues: Issues, ids: Iterable<string>): Change[] =>
  [...ids].flatMap((id) => (issues.has(id) ? [{ id, before: issues.get(id)!, after: null }] : []));

/** The value between two neighbours, or just outside the first or last one. */
export const between = (above?: number, below?: number) =>
  above === undefined ? (below ?? 1) - 1 : below === undefined ? above + 1 : (above + below) / 2;
