import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const folder = new URL('../src/css/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, folder), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = new Map([...read('tokens.css').matchAll(/(--[\w-]+): light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)/g)].map(([, name, light, dark]) => [name, [light, dark]] as const));

/** Contrast as WCAG 2.2 defines it: 1 is invisible, 21 is black on white. */
const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const check = (inks: string[], papers: string[], least: number) => {
  for (const ink of inks) for (const paper of papers) for (const mode of [0, 1]) {
    const value = contrast(tokens.get(ink)![mode], tokens.get(paper)![mode]);
    assert.ok(value >= least, `${ink} on ${paper}, ${mode ? 'dark' : 'light'}: ${value.toFixed(2)} is below ${least}`);
  }
};
const PAPERS = ['--page', '--surface', '--raised', '--hover', '--chosen'];

test('colours and durations are only named in tokens.css', () => {
  for (const file of readdirSync(folder).filter((f) => f.endsWith('.css') && f !== 'tokens.css'))
    assert.deepEqual(read(file).match(/#[0-9a-f]{3,8}\b(?=[;\s,)])|\b(?:rgb|hsl|oklch)a?\(|\b\d*\.?\d+m?s\b/gi) ?? [], [], file);
});
test('every token that is used exists, and every one that exists is used', () => {
  const all = readdirSync(folder).filter((f) => f.endsWith('.css')).map(read).join('\n');
  const screens = readdirSync(new URL('../src/ui/', import.meta.url)).map((f) => readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8')).join('\n');
  for (const name of new Set([...all.matchAll(/^ {2,4}(--[\w-]+):/gm)].map((m) => m[1]))) assert.ok(all.includes(`var(${name}`) || screens.includes(name) || /--[as]-/.test(name), `${name} is never used`);
  const known = new Set([...all.matchAll(/(--[\w-]+):/g), ...screens.matchAll(/'(--[\w-]+)':/g)].map((m) => m[1]));
  for (const [, name] of all.matchAll(/var\((--[\w-]+)/g)) assert.ok(known.has(name), `${name} does not exist`);
});
test('text can be read on every surface, in light and in dark', () => {
  check(['--ink', '--ink-soft', '--ink-faint', '--bad'], PAPERS, 4.5);
  check(['--accent'], ['--surface', '--raised', '--hover', '--chosen'], 4.5);
  check(['--on-accent'], ['--accent'], 4.5);
});
test('the shapes that show a status stand out', () => {
  check([...tokens.keys()].filter((name) => name.startsWith('--s-')), ['--surface', '--raised'], 3);
});
