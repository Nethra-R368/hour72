import assert from 'node:assert/strict';
import test from 'node:test';
import { readPlace, writePlace } from '../src/app/address.ts';
import { COMMANDS, combo, keyNames } from '../src/app/commands.ts';
import { sort } from '../src/app/disk.ts';
import { seed } from '../src/model/seed.ts';

test('the address bar says what is on screen, and back again', () => {
  for (const place of [{ layout: 'list', filter: '', open: null }, { layout: 'board', filter: 'area:state undo & redo', open: 12 }, { layout: 'hours', filter: 'வெள்ளம் 100%', open: null }] as const)
    assert.deepEqual(readPlace(writePlace(place)), place);
  assert.equal(writePlace({ layout: 'board', filter: ' is:todo ', open: 3 }), '#/board/3?f=is:todo');
});
test('a broken address opens the list instead of an error', () => {
  for (const hash of ['', '#', '#/nowhere', '#/list/abc', '#/list/-1', '#%%%', '#/board/99999999']) assert.equal(readPlace(hash).open, null);
  assert.equal(readPlace('#/nowhere').layout, 'list');
  assert.equal(readPlace(`#/list?f=${'x'.repeat(9999)}`).filter.length, 200);
});
test('no key is bound twice, and every shortcut can be shown', () => {
  const keys = COMMANDS.flatMap((c) => c.keys ?? []);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(new Set(COMMANDS.map((c) => c.id)).size, COMMANDS.length);
  for (const key of keys) assert.ok(keyNames(key).every((name) => name.length > 0));
  // What needs a key can also be reached without one, except moving the cursor.
  for (const c of COMMANDS) assert.ok(c.keys || !c.onlyKeys, c.id);
});
test('keys are named the same way everywhere', () => {
  const press = (key: string, more = {}) => combo({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...more });
  assert.equal(press('?', { shiftKey: true }), '?');
  assert.equal(press('Z', { shiftKey: true, metaKey: true }), 'mod+shift+z');
  assert.equal(press('ArrowDown', { shiftKey: true }), 'shift+ArrowDown');
  assert.equal(press('C'), 'c');
});
test('broken records are set aside and the rest opens', () => {
  const { issues, lost } = sort([...seed(), { id: 'x' }, 'text', null]);
  assert.equal(issues.length, seed().length);
  assert.equal(lost.length, 3);
});
