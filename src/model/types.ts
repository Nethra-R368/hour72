// The data model. Everything on screen is drawn from a map of issues and a list of operations.
export type Status = 'backlog' | 'todo' | 'doing' | 'review' | 'done';
export type Area = 'layout' | 'state' | 'interaction' | 'edges' | 'proof';
export type Priority = 0 | 1 | 2 | 3 | 4;

export interface Issue {
  id: string;
  num: number; // shown as H-12
  title: string;
  note: string;
  status: Status;
  priority: Priority;
  area: Area;
  start: number | null; // hour of the finale, 0 to 71. null: not tied to the clock
  hours: number;
  order: number; // place inside its group. A card dropped between two others gets the middle value
}

/** In the order work moves through them: the order of the board and of every menu. */
export const STATUSES: readonly { id: Status; name: string }[] = [
  { id: 'backlog', name: 'If time is left' },
  { id: 'todo', name: 'To do' },
  { id: 'doing', name: 'In progress' },
  { id: 'review', name: 'In review' },
  { id: 'done', name: 'Done' },
];
/** The list starts with what is closest to done, so active work is on screen without scrolling. */
export const LIST_ORDER: readonly Status[] = ['review', 'doing', 'todo', 'backlog', 'done'];
export const AREAS: readonly { id: Area; name: string }[] = [
  { id: 'layout', name: 'Layout' },
  { id: 'state', name: 'State' },
  { id: 'interaction', name: 'Interaction' },
  { id: 'edges', name: 'Edge cases' },
  { id: 'proof', name: 'Proof' },
];
export const PRIORITIES: readonly { id: Priority; name: string }[] = [
  { id: 4, name: 'Urgent' },
  { id: 3, name: 'High' },
  { id: 2, name: 'Medium' },
  { id: 1, name: 'Low' },
  { id: 0, name: 'No priority' },
];
export const statusName = (id: Status) => STATUSES.find((s) => s.id === id)!.name;
export const areaName = (id: Area) => AREAS.find((a) => a.id === id)!.name;
export const priorityName = (id: Priority) => PRIORITIES.find((p) => p.id === id)!.name;
export const keyOf = (issue: Issue) => `H-${issue.num}`;

/** Saved data is not trusted: one broken record must not stop the other records from opening. */
export function isIssue(x: unknown): x is Issue {
  const i = x as Issue;
  return !!i && typeof i === 'object' && typeof i.id === 'string' && Number.isInteger(i.num) && typeof i.title === 'string' && i.title.trim() !== ''
    && typeof i.note === 'string' && STATUSES.some((s) => s.id === i.status) && AREAS.some((a) => a.id === i.area) && PRIORITIES.some((p) => p.id === i.priority)
    && (i.start === null || (Number.isInteger(i.start) && i.start >= 0 && i.start < 72)) && Number.isInteger(i.hours) && i.hours > 0 && Number.isFinite(i.order);
}
