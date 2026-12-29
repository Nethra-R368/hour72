// Search for the command menu. A letter must follow the one before it, or start a later word: "ss" and "set st" find "Set status".
// Letters picked from the middle of words would match almost anything.
export interface Hit { score: number; at: number[] }

export function fuzzy(query: string, text: string): Hit | null {
  const q = query.toLowerCase().replace(/\s+/g, '');
  const t = text.toLowerCase();
  if (!q) return { score: 0, at: [] };
  const starts = [...t].flatMap((_, i) => (i === 0 || /[^\p{L}\p{M}\p{N}]/u.test(t[i - 1]) ? [i] : []));
  const dead = new Set<string>(); // places already tried in vain, so a long query stays fast
  const from = (n: number, i: number): number[] | null => {
    if (t[i] !== q[n] || dead.has(`${n},${i}`)) return null;
    if (n === q.length - 1) return [i];
    for (const next of [i + 1, ...starts.filter((s) => s > i + 1)]) {
      const rest = from(n + 1, next);
      if (rest) return [i, ...rest];
    }
    dead.add(`${n},${i}`);
    return null;
  };
  for (const first of [...starts, ...Array(t.length).keys()]) {
    const at = from(0, first);
    if (!at) continue;
    const runs = at.filter((place, n) => place === at[n - 1] + 1).length;
    return { score: runs * 10 + at.filter((place) => starts.includes(place)).length * 8 - at[0] * 0.1 - t.length * 0.01, at };
  }
  return null;
}
