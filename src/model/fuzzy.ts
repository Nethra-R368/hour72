// Search for the command menu: the letters must appear in order. Starts of words and runs of letters count more.
export interface Hit { score: number; at: number[] }

export function fuzzy(query: string, text: string): Hit | null {
  const q = query.toLowerCase().replace(/\s+/g, '');
  const t = text.toLowerCase();
  if (!q) return { score: 0, at: [] };
  const whole = t.indexOf(query.toLowerCase().trim());
  if (whole >= 0) {
    const start = whole === 0 || /\W/.test(t[whole - 1]);
    return { score: 100 + (start ? 50 : 0) - whole * 0.1 - t.length * 0.01, at: Array.from(query.trim(), (_, i) => whole + i) };
  }
  const at: number[] = [];
  let score = 0;
  for (let i = 0, from = 0; i < q.length; i++) {
    // Prefer the start of a word if this letter begins one further on.
    let place = t.indexOf(q[i], from);
    if (place < 0) return null;
    if (place !== at.at(-1)! + 1) {
      const word = [...t.slice(from).matchAll(/(?<=^|\W)\w/g)].find((m) => m[0] === q[i]);
      if (word) place = from + word.index;
    }
    score += place === (at.at(-1) ?? -2) + 1 ? 6 : place === 0 || /\W/.test(t[place - 1]) ? 5 : 1;
    at.push(place);
    from = place + 1;
  }
  return { score: score - t.length * 0.01, at };
}
