// The promises of the plan, checked in a real browser: npm run build, then npm run test:browser.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, BrowserContextOptions, Page } from 'playwright-core';
import { preview } from 'vite';
import type { PreviewServer } from 'vite';

let server: PreviewServer;
let browser: Browser;
let home = '';
before(async () => {
  server = await preview({ preview: { port: 4180, host: '127.0.0.1' }, logLevel: 'error' });
  home = `http://127.0.0.1:${(server.httpServer.address() as { port: number }).port}/`;
  browser = await chromium.launch({ channel: 'chrome' });
});
// On some Windows machines Chrome ends but its pipes stay open, so closing gets two seconds at most.
const soon = () => new Promise((ok) => { setTimeout(ok, 2000); });
after(async () => { await Promise.race([browser?.close(), soon()]); await Promise.race([server?.close(), soon()]); });

const PHONE: BrowserContextOptions = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
/** Opens the app like a new visitor. Any error in the console fails the test at the end. */
async function visit(run: (page: Page) => Promise<void>, to = '', options: BrowserContextOptions = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', ...options });
  const wrong: string[] = [];
  context.on('page', (p) => { p.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); }); p.on('pageerror', (e) => wrong.push(e.message)); });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(home + to);
    await page.waitForSelector('.rows, .empty');
    await run(page);
    assert.deepEqual(wrong, []);
  } finally { await context.close(); }
}
const press = async (page: Page, ...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };
const keyAt = (page: Page) => page.evaluate(() => document.activeElement?.closest('[data-id]')?.querySelector('.key')?.textContent ?? document.activeElement?.tagName);
const rowsOf = (page: Page) => page.$$eval('.row', (all) => all.map((el) => el.querySelector('.key')!.textContent!));
const saved = (page: Page) => page.waitForFunction(() => document.querySelector('nav [role=status]')?.textContent === 'Saved on this device');
const column = (page: Page, name: string) => page.locator(`[data-column=${name}]`);

test('without a mouse: filter, select eight, finish them, change your mind', () => visit(async (page) => {
  await press(page, '/');
  await page.keyboard.type('is:todo');
  await press(page, 'Enter');
  const all = await rowsOf(page);
  assert.equal(all.length, 25);
  assert.equal(await keyAt(page), all[0]);
  for (let i = 0; i < 7; i++) await press(page, 'Shift+ArrowDown');
  assert.match(await page.innerText('.picked'), /^8 selected/);
  await press(page, 's');
  await page.keyboard.type('done');
  await press(page, 'Enter');
  assert.deepEqual(await rowsOf(page), all.slice(8));
  assert.equal(await keyAt(page), all[8], 'the cursor lands on the next row that is still there');
  await press(page, 'Control+z');
  assert.deepEqual(await rowsOf(page), all, 'all eight are back in their places');
  assert.match(await page.innerText('.picked'), /^8 selected/);
  assert.equal(await keyAt(page), all[0]);
  await press(page, 'Control+Shift+z');
  assert.equal((await rowsOf(page)).length, 17);
}));

test('the fast way: a letter opens the choices, a digit picks one, Alt moves the row', () => visit(async (page) => {
  await press(page, 'j', 'j', 's');
  assert.equal(await page.innerText('dialog [aria-selected=true] .text'), 'To do', 'the choice it has now is under the cursor');
  await press(page, '3');
  await page.locator('dialog').waitFor({ state: 'detached' });
  assert.match(await page.innerText('section[aria-label^="In progress"]'), /H-7/);
  assert.equal(await keyAt(page), 'H-7');
  await press(page, 'j', 'Alt+ArrowDown');
  assert.deepEqual((await rowsOf(page)).slice(2, 5), ['H-9', 'H-8', 'H-10']);
  await press(page, 'Alt+ArrowUp', 'Control+b');
  assert.deepEqual((await column(page, 'todo').locator('.key').allTextContents()).slice(0, 3), ['H-8', 'H-9', 'H-10']);
}));

test('undo still works after a reload', () => visit(async (page) => {
  await press(page, 'j', 'j', 'Delete');
  assert.ok(!(await rowsOf(page)).includes('H-7'));
  await saved(page);
  await page.reload();
  await page.waitForSelector('.row');
  assert.ok(!(await rowsOf(page)).includes('H-7'));
  await press(page, 'Control+z');
  assert.equal((await rowsOf(page))[1], 'H-7');
}));

test('two tabs stay in step', () => visit(async (page) => {
  const other = await page.context().newPage();
  await other.goto(home);
  await other.waitForSelector('.row');
  await page.bringToFront();
  await press(page, 'j', 'c');
  await page.keyboard.type('Written in the first tab');
  await press(page, 'Enter');
  await other.waitForSelector('text=Written in the first tab');
}));

test('Escape closes one layer at a time and gives the focus back', () => visit(async (page) => {
  await press(page, '/');
  await page.keyboard.type('area:state');
  await press(page, 'Enter', 'x', 'Enter');
  await page.waitForSelector('.panel');
  await press(page, 'Control+k');
  assert.equal(await page.locator('dialog').count(), 1);
  await press(page, 'Escape');
  await page.locator('dialog').waitFor({ state: 'detached' });
  assert.equal(await page.locator('.panel').count(), 1);
  await press(page, 'Escape');
  assert.equal(await page.locator('.panel').count(), 0);
  assert.equal(await keyAt(page), (await rowsOf(page))[0]);
  assert.equal(await page.locator('.picked').count(), 1);
  await press(page, 'Escape');
  assert.equal(await page.locator('.picked').count(), 0);
  assert.equal(await page.inputValue('#filter'), 'area:state');
  await press(page, 'Escape');
  assert.equal(await page.inputValue('#filter'), '');
}));

test('one view, three drawings: filter, selection and cursor survive the switch', () => visit(async (page) => {
  await page.goto(`${home}#/list?f=area:state`);
  await press(page, 'j', 'j', 'x', 'j');
  const at = await keyAt(page);
  await press(page, '2');
  await page.waitForSelector('.board');
  assert.equal(await keyAt(page), at);
  assert.equal(await page.locator('.card[data-picked]').count(), 1);
  await press(page, '3');
  await page.waitForSelector('.hours');
  assert.match(page.url(), /#\/hours\?f=area:state$/);
  await page.goBack();
  await page.waitForSelector('.board');
  await page.reload();
  assert.equal(await page.inputValue('#filter'), 'area:state');
}));

test('a new issue: the error is beside the field, the draft survives closing', () => visit(async (page) => {
  await press(page, 'c', 'Control+Enter');
  assert.equal(await page.innerText('#new-error'), 'Give it a title first.');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Title');
  await page.keyboard.type('Half a thought');
  await press(page, 'Escape');
  await page.locator('dialog').waitFor({ state: 'detached' });
  await press(page, 'c');
  assert.equal(await page.inputValue('dialog [aria-label=Title]'), 'Half a thought');
  await page.fill('dialog [aria-label="Starts at hour"]', '71');
  await page.fill('dialog [aria-label="Length in hours"]', '4');
  assert.equal(await page.innerText('dialog #hour-error'), 'Ends 3 h after the finale.');
  await page.fill('dialog [aria-label="Length in hours"]', '1');
  await page.click('text=Create issue');
  assert.equal(await keyAt(page), 'H-35');
}));

test('editing in the panel: saved on leaving the field, listed in the history', () => visit(async (page) => {
  const title = page.locator('.panel [aria-label=Title]');
  await title.fill('Renamed');
  await press(page, 'Enter');
  await page.waitForSelector('.row:has-text("Renamed")');
  await title.fill('  ');
  assert.equal(await page.innerText('#title-error'), 'Give it a title first.');
  await page.click('.panel [aria-label=Close]');
  await page.waitForSelector('.row:has-text("Renamed")');
  await press(page, 'Enter');
  assert.match(await page.innerText('.history'), /H-9: new title/);
}, '#/list/9'));

test('a card is dragged with the mouse, Escape puts it back, and no click slips through', () => visit(async (page) => {
  const from = (await column(page, 'todo').locator('.card').first().boundingBox())!;
  const to = (await column(page, 'doing').boundingBox())!;
  const drag = async () => { await page.mouse.move(from.x + 80, from.y + 12); await page.mouse.down(); await page.mouse.move(from.x + 100, from.y + 40, { steps: 4 }); await page.mouse.move(to.x + 100, to.y + 120, { steps: 6 }); };
  await drag();
  assert.equal(await page.locator('.ghost').count(), 1);
  await press(page, 'Escape');
  await page.mouse.up();
  assert.equal(await page.locator('.ghost').count(), 0);
  assert.equal(await column(page, 'doing').locator('.card').count(), 0);
  await drag();
  await page.mouse.up();
  assert.equal(await column(page, 'doing').locator('.card').count(), 1);
  assert.equal(await page.locator('.panel').count(), 0);
  await press(page, 'Control+z');
  assert.equal(await column(page, 'todo').locator('.card .key').first().innerText(), 'H-7');
}, '#/board'));

/** One finger on the glass, sent the way Chrome gets it from a real screen. */
const fingerOf = async (page: Page) => {
  const touch = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
};
test('on a phone: a held card lifts and drops, and undo needs no keyboard', () => visit(async (page) => {
  const finger = await fingerOf(page);
  const cards = column(page, 'backlog').locator('.card');
  const [first, last] = [(await cards.nth(0).boundingBox())!, (await cards.nth(2).boundingBox())!];
  assert.equal(await cards.nth(0).locator('.key').innerText(), 'H-32');
  await finger('touchStart', first.x + 100, first.y + 20);
  await page.waitForSelector('.ghost');
  for (let i = 1; i <= 6; i++) await finger('touchMove', first.x + 100, first.y + 20 + (i * (last.y + last.height - first.y)) / 6);
  await finger('touchEnd');
  assert.deepEqual(await cards.locator('.key').allTextContents(), ['H-33', 'H-34', 'H-32']);
  assert.equal(await page.locator('.panel').count(), 0, 'dropping a card does not open it');
  await page.tap('[aria-label=Menu]');
  await page.tap('dialog >> text=Undo');
  assert.deepEqual(await cards.locator('.key').allTextContents(), ['H-32', 'H-33', 'H-34']);
  await page.tap('[aria-label=Menu]');
  await page.tap('dialog >> text=Command menu');
  assert.equal(await page.locator('dialog.command').count(), 1);
}, '#/board', PHONE));

test('on a phone: a swipe scrolls and lifts nothing', () => visit(async (page) => {
  const finger = await fingerOf(page);
  const list = column(page, 'todo').locator('ul');
  await list.evaluate((el) => { document.querySelector('.board')!.scrollLeft = el.parentElement!.offsetLeft - 8; });
  const card = (await list.locator('.card').nth(2).boundingBox())!;
  await finger('touchStart', card.x + 100, card.y + 20);
  for (let i = 1; i <= 6; i++) await finger('touchMove', card.x + 100, card.y + 20 - i * 25);
  assert.equal(await page.locator('.ghost').count(), 0);
  await finger('touchEnd');
  await page.waitForFunction(() => document.querySelector('[data-column=todo] ul')!.scrollTop > 40);
}, '#/board', PHONE));

test('every edge case opens by its link', async () => {
  await visit(async (page) => {
    await page.goto(`${home}?try=slow`);
    await page.waitForSelector('.skeleton');
    await page.waitForSelector('.row');
  });
  await visit(async (page) => {
    assert.match(await page.innerText('main'), /This browser refuses to save/);
    await press(page, 'j', 'x');
    await page.click('.picked >> text=Done');
    assert.match(await page.innerText('.toast'), /H-5: Done/);
  }, '?try=blocked');
  await visit(async (page) => {
    assert.match(await page.innerText('.empty'), /No issues yet/);
    await page.click('.empty >> text=New issue');
    await page.keyboard.type('The first one');
    await press(page, 'Enter');
    assert.deepEqual(await rowsOf(page), ['H-1']);
  }, '?try=empty');
  await visit(async (page) => {
    assert.match(await page.innerText('main'), /3 saved records could not be read/);
    assert.equal(await page.locator('.row').count(), 34);
  }, '?try=broken');
  await visit(async (page) => {
    assert.match(await page.innerText('.empty'), /Nothing matches “zebra”/);
    await page.click('text=Clear the filter');
    assert.equal(await page.locator('.card').count(), 34);
  }, '#/board?f=zebra');
  await visit(async (page) => { assert.match(await page.innerText('.untimed'), /5 more issues are not tied to the clock/); }, '#/hours?f=is:done');
});

test('1,000 issues with awful titles: no sideways scroll, and a key press is drawn in time', () => visit(async (page) => {
  assert.equal(await page.locator('.row').count(), 1000);
  const slow = await page.context().newCDPSession(page);
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const times: number[] = await page.evaluate(async () => {
    const out: number[] = [];
    for (let i = 0; i < 12; i++) {
      const from = performance.now();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true, cancelable: true }));
      await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
      out.push(performance.now() - from);
    }
    return out.sort((a, b) => a - b);
  });
  console.log(`  1,000 issues, processor slowed 4 times: a key press takes ${times[6].toFixed(0)} ms (middle of 12), ${times[11].toFixed(0)} ms at worst`);
  assert.ok(times[6] < 300, `${times[6]} ms`);
}, '?try=many'));

test('no width scrolls sideways', async () => {
  for (const to of ['#/list', '#/board', '#/hours', '#/list/36']) await visit(async (page) => {
    for (const width of [360, 390, 768, 1024, 1200, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const wide = await page.evaluate(() => {
        const rows = document.querySelector('.rows')!;
        return { page: document.documentElement.scrollWidth - innerWidth, rows: rows.matches('.board') ? 0 : rows.scrollWidth - rows.clientWidth };
      });
      assert.deepEqual(wide, { page: 0, rows: 0 }, `${width} px, ${to}`);
    }
  }, `?try=many${to}`);
});

test('less motion: the same steps without the movement', () => visit(async (page) => {
  await press(page, 'j', 'j', 'x', 'j', 'x', 's', 'Enter');
  assert.deepEqual(await page.evaluate(() => document.getAnimations().map((a) => a.effect?.getTiming().duration).filter((d) => d !== 0)), []);
}, '', { reducedMotion: 'reduce' }));

test('after the first visit it opens without a network', () => visit(async (page) => {
  await page.waitForFunction(async () => { await navigator.serviceWorker.ready; return !!navigator.serviceWorker.controller; });
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector('.row');
  assert.match(await page.innerText('main'), /You are offline/);
  await page.context().setOffline(false);
}, '', { serviceWorkers: 'allow' }));
