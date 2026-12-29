// How the labelling is shared out, and about how much of a coding agent's tokens a whole run takes.
// A helper reads its agent's whole set-up before it sees one pull request, often 50,000 to 150,000 tokens of it, so a
// helper for each file spends most of its tokens on starting. Several files each cost far less, and the labels come out the same.

/** The most text one helper gets, in bytes: about four full files, which is as far as the labels were tested to come out the same as with one each. */
const ROOM = 170000;

/**
 * files: [{ name, size }], in order. Each file has one first reader, and three spread across the list (all of them, when there
 * are fewer) also go to a second reader, never the same one, so the report can say how often two agree.
 */
export function shareOut(files) {
  if (!files.length) return [];
  const twice = [...new Set([1, 3, 5].map((i) => files[Math.floor((i * files.length) / 6)]))];
  const total = [...files, ...twice].reduce((n, f) => n + f.size, 0), sum = (l) => l.reduce((n, f) => n + f.size, 0);
  const n = Math.max(2, Math.ceil(total / ROOM)), firsts = Math.min(n, files.length);
  const helpers = Array.from({ length: n }, () => ({ first: [], second: [] }));
  // Neighbouring files stay together: each helper takes the next ones until it has its part of the whole.
  let i = 0;
  helpers.slice(0, firsts).forEach((h, k) => {
    const part = sum(files.slice(i)) / (firsts - k), must = firsts - k - 1; // leave at least one file for each helper after this one
    do h.first.push(files[i++]); while (i < files.length - must && sum(h.first) + files[i].size / 2 <= part);
  });
  while (i < files.length) helpers[firsts - 1].first.push(files[i++]);
  for (const f of twice) helpers.filter((h) => !h.first.includes(f)).sort((a, b) => sum([...a.first, ...a.second]) - sum([...b.first, ...b.second]))[0].second.push(f);
  return helpers.map((h) => ({ first: h.first.map((f) => f.name), second: h.second.map((f) => f.name), size: sum([...h.first, ...h.second]) }));
}

/**
 * About what a whole run takes, from what test runs used (docs/cost.md). Two ends, because a coding agent starts every
 * conversation and every helper with its own set-up: instructions, tools and connected apps. `light` and `heavy` are the
 * smallest and largest set-ups measured, in tokens. `dollars` is at the list prices of the Claude models the guide names.
 */
export const SETUP = { light: 50000, heavy: 165000 };
const MAIN = { write: 5, read: 0.2, out: 20 }, HELPER = { write: 2.5, read: 0.1, out: 10 }; // dollars a million tokens: Opus 5.6 and Sonnet 5.6, December 2026
export function about(files) {
  // One conversation: what it starts with, what it reads and writes on top, how many turns it takes and how much of it is writing.
  const talk = (price, setup, added, turns, out) => ({ fresh: setup + added + out, dollars: ((setup + added) * price.write + (turns - 1) * (setup + added / 2) * price.read + out * price.out) / 1e6 });
  const end = (setup) => {
    const all = [talk(MAIN, setup, 95000, 26, 30000), ...[1, 2].map(() => talk(HELPER, setup, 25000, 5, 4000)), // the agent itself, then one helper for the fixes and one for the plans
      ...shareOut(files).map((h) => { const k = h.first.length + h.second.length; return talk(HELPER, setup, 6500 + h.size / 2.53 + 3200 * k, k + 3, 3200 * k); })];
    return { tokens: all.reduce((n, x) => n + x.fresh, 0), dollars: all.reduce((n, x) => n + x.dollars, 0) };
  };
  return { helpers: shareOut(files).length + 2, light: end(SETUP.light), heavy: end(SETUP.heavy) };
}
