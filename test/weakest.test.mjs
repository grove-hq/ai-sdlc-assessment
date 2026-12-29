import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The page's own pick of the figure a step shows, run here on made-up scores.
const page = readFileSync(new URL('../templates/report.html', import.meta.url), 'utf8');
const from = page.indexOf('const weakest='), src = page.slice(from, page.indexOf('\n', from));
const LADDER = ['bad', 'near', 'good', 'great'], ids = ['par', 'build', 'test', 'review'];
const pick = (stages, start) => new Function('inStep', 'LADDER', 'begins', `${src};return weakest('Delivery')`)(() => stages.map((s, i) => [s, {}, i]), LADDER, (id) => id === start)[0];

test('a step never shows a better score than the lowest one in it, wherever to start is', () => {
  const ks = [...LADDER, 'none'], rank = (k) => (k === 'none' ? 9 : LADDER.indexOf(k));
  let n = 0;
  for (const a of ks) for (const b of ks) for (const c of ks) for (const d of ks) for (const start of [null, ...ids]) {
    const l = [a, b, c, d].map((k, i) => ({ id: ids[i], k })), got = pick(l, start), low = Math.min(...l.map((s) => rank(s.k)));
    assert.equal(rank(got.k), low, `${[a, b, c, d]} starting at ${start}`);
    if (start && rank(l[ids.indexOf(start)].k) === low) assert.equal(got.id, start);
    n++;
  }
  assert.equal(n, 5 ** 4 * 5);
});

test('of equal scores it shows the one furthest from its target', () => {
  const l = [{ id: 'par', k: 'near', near: 1.6 }, { id: 'build', k: 'near', near: 5.25 }, { id: 'test', k: 'near', near: 1.2 }, { id: 'review', k: 'good', near: 0.9 }];
  assert.equal(pick(l, 'plan').id, 'build');
  assert.equal(pick(l, 'par').id, 'par');
});
