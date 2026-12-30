import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { impactOf, saysMore, saysRange } from '../scripts/impact.mjs';
import { gainsOf, valueOf } from '../scripts/value.mjs';

const rules = JSON.parse(readFileSync(new URL('../benchmarks.json', import.meta.url), 'utf8')).value;
const team = (over = {}) => ({ bets: [{ share: 30, want: 35, fresh: 80 }, { share: 10, want: 25, fresh: 30 }, { share: 19, want: 20, fresh: 50 }], merged: 647, weeks: 90 / 7, fresh: 46, freshGoal: 60, back: 12, judged: 200, rate: 9.3, shown: true, clear: false, rules, ...over });
const card = (kind, over = {}) => ({ key: kind, kind, type: 'slow', size: 10, ...over });
const scored = (over = {}) => Object.fromEntries(['plan', 'stock', 'review', 'build', 'par', 'test'].map((k) => [k, { k: over[k] || 'good' }]));

test('everything on target at once is the whole gain the headline prints', () => {
  for (const over of [{}, { bets: [], plain: 160 }, { shown: false }, { back: null, judged: 0 }, { rate: 30 }]) {
    const v = valueOf(team(over)), g = gainsOf(team(over)), [alone] = g.range({ x: 100, y: 100, pace: 1, firm: 1 });
    assert.ok(Math.abs(alone - g.gain) < 1e-9);
    assert.ok(Math.abs(g.gain - (v.to - v.now)) <= 1, JSON.stringify(over));
  }
});
test('no action could add more than the headline does, or less than nothing', () => {
  const g = gainsOf(team());
  for (const m of [{ x: 5 }, { y: 7 }, { pace: 1 }, { firm: 1 }]) for (const v of g.range(m)) assert.ok(v >= -1e-9 && v <= g.gain, JSON.stringify(m));
});
test('one gain is counted once: the lowest score carries it, and plan quality wins a tie', () => {
  const l = [card('build'), card('review'), card('plan')];
  const tie = impactOf(l, team(), { scored: scored({ build: 'near', review: 'near', plan: 'near' }) });
  assert.ok(tie[2].hi > 0); assert.deepEqual([tie[0], tie[1]], [{ as: 2 }, { as: 2 }]);
  const slow = impactOf(l, team(), { scored: scored({ build: 'near', review: 'bad', plan: 'near' }) });
  assert.ok(slow[1].hi > 0); assert.deepEqual(slow[2], { as: 1 });
});
test('more at once never carries the gain while it has to wait', () => {
  const l = [card('par'), card('review')], s = { scored: scored({ par: 'bad', review: 'near' }) };
  assert.ok(impactOf(l, team(), s)[0].hi > 0);
  assert.deepEqual(impactOf(l, team(), { ...s, parWaits: true })[0], { as: 1 });
});
test('plans nobody could find carry nothing and share nothing', () => {
  const out = impactOf([card('plan', { unread: true }), card('build')], team(), { scored: scored({ plan: 'bad', build: 'near' }) });
  assert.deepEqual(out[0], {}); assert.ok(out[1].hi > 0);
});
test('time is not counted twice: work outside the strategy shares the bet it would go to, and one part’s fixes share all of them', () => {
  const out = impactOf([card('strategy', { key: 'less', type: 'ideal', short: true, size: 15 }), card('strategy', { key: 'unplaced', type: 'outside', size: 6 }), card('ready', { key: 'upkeep', type: 'mixcheck', size: 10 }), card('strategy', { key: 'repeat', type: 'repeat', size: 5 })], team());
  assert.ok(out[0].hi > 0 && out[2].hi > 0);
  assert.deepEqual([out[1], out[3]], [{ as: 0 }, { as: 2 }]);
});
test('what the headline can’t see gets no figure', () => {
  assert.deepEqual(impactOf([card('build')], team({ shown: false }), { scored: scored({ build: 'bad' }) }), [{}], 'too few builders to show their pace');
  assert.deepEqual(impactOf([card('ready', { key: 'upkeep', type: 'mixcheck' })], team({ fresh: 70 })), [{}], 'new work is already on target');
  assert.equal(impactOf([card('build')], team({ weeks: 0 })), null);
});
test('a label goes by the share of the gain, so the same card is worth less in a bigger headline', () => {
  const [a] = impactOf([card('ready', { key: 'upkeep', type: 'mixcheck', size: 14 })], team({ shown: false, back: 5, bets: [{ share: 60, want: 60, fresh: 160 }] })), [b] = impactOf([card('ready', { key: 'upkeep', type: 'mixcheck', size: 14 })], team());
  assert.equal(a.band, 0); assert.ok(b.share < a.share);
});
test('a range reads as plainly as the headline', () => {
  assert.equal(saysMore({ lo: 10.1, hi: 20 }, 10, 34), '+10 to 20');
  assert.equal(saysMore({ lo: 0.2, hi: 0.8 }, 10, 34), 'up to +1');
  assert.equal(saysMore({ lo: 0, hi: 0.3 }, 10, 34), 'up to +1');
  assert.equal(saysMore({ lo: 1.26, hi: 2.4 }, 4.6, 9), '+1.3 to 2.4');
  assert.equal(saysMore({ lo: 6.1, hi: 6.4 }, 13, 7), '+6');
  assert.equal(saysMore({ lo: 4.56, hi: 4.56 }, 4.6, 4.5), '+4.5', 'never more than the headline adds');
  assert.match(saysRange({ alone: 3.4, last: 10.2, lo: 3.4, hi: 10.2 }, 10, 34, 'new work on your bets'), /^Could add 3 to 10 of the 34 more .* It’s 3 if this is all you change, and 10 if you do everything else too\.$/);
});
test('the page says what every + counts, beside the list', () => {
  const report = readFileSync(new URL('../templates/report.html', import.meta.url), 'utf8');
  assert.match(report, /<p id="goal">/); assert.match(report, /in pull requests a week/);
  assert.match(report, /const factsOf=[^\n]*gainOf\(c\)/, 'and again on each opened action, in the list and in a finding'); assert.match(report, /more \$\{COUNTS\(\)\}/);
});
