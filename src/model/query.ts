// List, board and hours are three drawings of one query: filter, then group, then sort.
import { AREAS, BOARD, PRIORITIES, STATUSES, keyOf } from './types.ts';
import type { Area, Issue, Priority, Status } from './types.ts';
import type { Issues } from './ops.ts';

export type Layout = 'list' | 'board' | 'hours';
export interface Group { id: string; name: string; status?: Status; ids: string[] }
export interface Filter { words: string[]; status: Set<Status>; area: Set<Area>; priority: Set<Priority>; day: Set<string> }

export const DAYS = [
  { id: '1', name: 'Day 1', from: 0, to: 24 },
  { id: '2', name: 'Day 2', from: 24, to: 48 },
  { id: '3', name: 'Day 3', from: 48, to: 72 },
];
export const dayOf = (start: number | null) => (start === null ? 'none' : DAYS.find((d) => start < d.to)!.id);

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const pick = <T extends { id: unknown; name: string }>(all: readonly T[], text: string) =>
  all.filter((x) => squash(x.name).startsWith(squash(text)) || String(x.id) === text.toLowerCase()).map((x) => x.id as T['id']);

/** "is:todo area:state undo" becomes sets and words. A part that means nothing is searched for as plain text. */
export function parseFilter(text: string): Filter {
  const filter: Filter = { words: [], status: new Set(), area: new Set(), priority: new Set(), day: new Set() };
  for (const part of text.toLowerCase().split(/\s+/).filter(Boolean)) {
    const [, name, value] = part.match(/^(is|area|priority|day):(.+)$/) ?? [];
    const found = name === 'is' ? pick(STATUSES, value).map((x) => filter.status.add(x))
      : name === 'area' ? pick(AREAS, value).map((x) => filter.area.add(x))
      : name === 'priority' ? pick(PRIORITIES, value).map((x) => filter.priority.add(x))
      : name === 'day' && (value === 'none' || DAYS.some((d) => d.id === value)) ? [filter.day.add(value)] : [];
    if (!found.length) filter.words.push(part);
  }
  return filter;
}
export function matches(issue: Issue, filter: Filter): boolean {
  if (filter.status.size && !filter.status.has(issue.status)) return false;
  if (filter.area.size && !filter.area.has(issue.area)) return false;
  if (filter.priority.size && !filter.priority.has(issue.priority)) return false;
  if (filter.day.size && !filter.day.has(dayOf(issue.start))) return false;
  const text = `${keyOf(issue)} ${issue.title} ${issue.note}`.toLowerCase();
  return filter.words.every((word) => text.includes(word));
}

const byOrder = (a: Issue, b: Issue) => a.order - b.order || a.num - b.num;
export function groupsOf(issues: Issues, text: string, layout: Layout): Group[] {
  const filter = parseFilter(text);
  const rows = [...issues.values()].filter((issue) => matches(issue, filter));
  if (layout === 'hours') {
    const timed = rows.filter((i) => i.start !== null).sort((a, b) => a.start! - b.start! || byOrder(a, b));
    return DAYS.map((d) => ({ id: `day${d.id}`, name: d.name, ids: timed.filter((i) => dayOf(i.start) === d.id).map((i) => i.id) }));
  }
  const wanted = layout === 'board' ? BOARD : STATUSES.map((s) => s.id);
  const all = wanted.map((status) => ({
    id: status, status, name: STATUSES.find((s) => s.id === status)!.name,
    ids: rows.filter((i) => i.status === status).sort(byOrder).map((i) => i.id),
  }));
  return layout === 'board' ? all : all.filter((g) => g.ids.length);
}

/** Where the cursor goes when its row leaves the screen: the next row that is still there, else the one before it. */
export function settle(before: readonly string[], after: readonly string[], at: string | null): string | null {
  if (at === null || after.includes(at)) return at;
  const still = new Set(after);
  const place = before.indexOf(at);
  return before.slice(place + 1).find((id) => still.has(id)) ?? before.slice(0, Math.max(place, 0)).reverse().find((id) => still.has(id)) ?? null;
}
