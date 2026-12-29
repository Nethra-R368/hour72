import assert from 'node:assert/strict';
import test from 'node:test';
import { fuzzy } from '../src/model/fuzzy.ts';
import { dayOf, groupsOf, matches, parseFilter, settle } from '../src/model/query.ts';
import { seed } from '../src/model/seed.ts';
import { STATUSES } from '../src/model/types.ts';

const issues = new Map(seed().map((i) => [i.id, i]));
const ids = (text: string, layout: 'list' | 'board' | 'hours' = 'list') => groupsOf(issues, text, layout).flatMap((g) => g.ids);

test('filter words and named parts work together', () => {
  assert.ok(ids('').length === issues.size);
  assert.ok(ids('is:todo area:state').every((id) => issues.get(id)!.status === 'todo' && issues.get(id)!.area === 'state'));
  assert.deepEqual(ids('parity.md write'), ids('write parity.md'));
  assert.ok(ids('is:todo is:done').length > ids('is:done').length);
  assert.equal(ids('h-8')[0], 's8');
  assert.equal(ids('priority:urgent day:1').length, ids('day:1').filter((id) => issues.get(id)!.priority === 4).length);
});

test('a part nobody understands is searched for, not ignored', () => {
  assert.deepEqual(parseFilter('is:banana').words, ['is:banana']);
  assert.deepEqual(parseFilter('area: day:9').words, ['area:', 'day:9']);
  assert.equal(ids('is:banana').length, 0);
});

test('list, board and hours show the same issues', () => {
  assert.deepEqual(ids('area:layout').sort(), ids('area:layout', 'board').sort());
  assert.deepEqual(ids('area:layout', 'hours').sort(), ids('area:layout').filter((id) => issues.get(id)!.start !== null).sort());
  assert.equal(groupsOf(issues, 'is:done', 'board').length, 5);
  assert.equal(groupsOf(issues, 'is:done', 'list').length, 1);
});

test('the list starts with what is closest to done, the board follows the work', () => {
  const some = new Map(seed().slice(0, 5).map((i, n) => [i.id, { ...i, status: STATUSES[n].id }]));
  assert.deepEqual(groupsOf(some, '', 'list').map((g) => g.name), ['In review', 'In progress', 'To do', 'If time is left', 'Done']);
  assert.deepEqual(groupsOf(some, '', 'board').map((g) => g.name), ['If time is left', 'To do', 'In progress', 'In review', 'Done']);
});

test('hours belong to the right day', () => {
  assert.deepEqual([0, 23, 24, 47, 48, 71, null].map(dayOf), ['1', '1', '2', '2', '3', '3', 'none']);
  assert.ok(matches(issues.get('s1')!, parseFilter('day:none')));
});

test('the cursor lands on the next row that is still there', () => {
  const rows = ['a', 'b', 'c', 'd', 'e'];
  assert.equal(settle(rows, ['a', 'e'], 'b'), 'e');
  assert.equal(settle(rows, ['a', 'b'], 'd'), 'b');
  assert.equal(settle(rows, ['c'], 'c'), 'c');
  assert.equal(settle(rows, [], 'c'), null);
  assert.equal(settle(rows, rows, null), null);
});

test('command search: letters run on or start a word', () => {
  const names = ['Show shortcuts', 'Switch theme', 'Set status', 'Set priority', 'Go to board'];
  const best = (q: string) => names.map((n) => ({ n, hit: fuzzy(q, n) })).filter((x) => x.hit).sort((a, b) => b.hit!.score - a.hit!.score)[0]?.n;
  assert.equal(best('stat'), 'Set status');
  assert.equal(best('sp'), 'Set priority');
  assert.equal(best('set st'), 'Set status');
  assert.equal(best('hortc'), 'Show shortcuts');
  assert.equal(best('board'), 'Go to board');
  assert.equal(best('xq'), undefined);
  assert.deepEqual(fuzzy('gtb', 'Go to board')!.at, [0, 3, 6]);
  assert.equal(fuzzy('undo', 'Dry run: rebuild one screen'), null);
  assert.equal(fuzzy('a'.repeat(40), 'a '.repeat(39)), null);
});
