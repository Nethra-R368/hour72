import assert from 'node:assert/strict';
import test from 'node:test';
import { adds, between, commit, edits, emptyDoc, play, redo, removes, undo } from '../src/model/ops.ts';
import type { Change, Doc } from '../src/model/ops.ts';
import { NIGHTS, many, seed } from '../src/model/seed.ts';
import { isIssue } from '../src/model/types.ts';

const start: Doc = { ...emptyDoc, issues: new Map(seed().map((i) => [i.id, i])) };
const op = (label: string, changes: Change[]) => ({ id: label, at: 0, label, changes });
const same = (a: Doc, b: Doc) => assert.deepEqual([...a.issues].sort(), [...b.issues].sort());

test('eight issues change in one step and come back in one step', () => {
  const ids = [...start.issues.keys()].slice(6, 14);
  const done = commit(start, op('Done', edits(start.issues, ids, { status: 'done' })));
  assert.equal([...done.issues.values()].filter((i) => ids.includes(i.id) && i.status === 'done').length, 8);
  assert.equal(done.past.length, 1);
  same(undo(done).doc, start);
  same(redo(undo(done).doc).doc, done);
});

test('an edit that changes nothing leaves no trace', () => {
  const [first] = start.issues.values();
  assert.deepEqual(edits(start.issues, [first.id], { status: first.status, title: first.title }), []);
  assert.equal(commit(start, op('Nothing', [])), start);
});

test('undo puts back only the fields it changed', () => {
  const mine = commit(start, op('Status', edits(start.issues, ['s7'], { status: 'doing' })));
  // Another tab renames the same issue in the meantime.
  const theirs = { ...mine, issues: play(mine.issues, edits(mine.issues, ['s7'], { title: 'Renamed elsewhere' }), 'after') };
  const back = undo(theirs).doc.issues.get('s7')!;
  assert.equal(back.status, 'todo');
  assert.equal(back.title, 'Renamed elsewhere');
});

test('an issue another tab deleted is not brought back in pieces', () => {
  const mine = commit(start, op('Status', edits(start.issues, ['s7'], { status: 'doing' })));
  const gone = { ...mine, issues: play(mine.issues, removes(mine.issues, ['s7']), 'after') };
  assert.equal(undo(gone).doc.issues.has('s7'), false);
});

test('create, delete and undo of both', () => {
  const issue = { ...seed()[0], id: 'new', num: 99 };
  const made = commit(start, op('Create', adds(issue)));
  assert.equal(made.issues.get('new')!.num, 99);
  const gone = commit(made, op('Delete', removes(made.issues, ['new', 's7'])));
  assert.equal(gone.issues.size, start.issues.size - 1);
  same(undo(gone).doc, made);
  same(undo(undo(gone).doc).doc, start);
});

test('a new change clears redo', () => {
  const one = commit(start, op('One', edits(start.issues, ['s7'], { priority: 1 })));
  const back = undo(one).doc;
  assert.equal(back.future.length, 1);
  assert.equal(commit(back, op('Two', edits(back.issues, ['s8'], { priority: 1 }))).future.length, 0);
});

test('180 random steps, undone one by one, end where they began', () => {
  let random = 7;
  const next = (n: number) => (random = (random * 48271) % 2147483647) % n;
  let doc = start;
  const states = [doc];
  for (let i = 0; i < 180; i++) {
    const ids = [...doc.issues.keys()].filter(() => next(5) === 0);
    const changes = next(6) === 0 ? removes(doc.issues, ids.slice(0, 1)) : next(5) === 0 ? adds({ ...seed()[next(30)], id: `r${i}`, num: 100 + i })
      : edits(doc.issues, ids, { status: (['todo', 'doing', 'done'] as const)[next(3)], order: next(50) / 2 });
    if (!changes.length) continue;
    doc = commit(doc, op(`${i}`, changes));
    states.push(doc);
  }
  for (let i = states.length - 2; i >= 0; i--) { doc = undo(doc).doc; same(doc, states[i]); }
});

test('a card dropped between two others gets a place between them', () => {
  assert.equal(between(1, 2), 1.5);
  assert.equal(between(undefined, 4), 3);
  assert.equal(between(4, undefined), 5);
  assert.equal(between(), 0);
});

test('every issue of the plan is valid, and broken ones are recognised', () => {
  assert.ok(seed().every(isIssue));
  assert.ok(many().every(isIssue));
  assert.equal(new Set(many().map((i) => i.id)).size, 1000);
  const [good] = seed();
  for (const bad of [null, 5, {}, { ...good, title: ' ' }, { ...good, status: 'lost' }, { ...good, start: 72 }, { ...good, hours: 0 }, { ...good, order: NaN }]) assert.equal(isIssue(bad), false);
});

test('the plan fits the clock: nothing overlaps, nights are free, ready by hour 70', () => {
  const taken = Array.from({ length: 72 }, () => '');
  const book = (from: number, to: number, what: string) => { for (let h = from; h < to; h++) { assert.equal(taken[h], '', `hour ${h}: ${taken[h]} and ${what}`); taken[h] = what; } };
  for (const [from, to] of NIGHTS) book(from, to, 'sleep');
  for (const i of seed()) if (i.start !== null) book(i.start, i.start + i.hours, i.title);
  assert.deepEqual(taken.flatMap((what, h) => (what ? [] : [h])), [70, 71]);
});
