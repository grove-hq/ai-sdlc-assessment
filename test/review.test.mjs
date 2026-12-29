import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ranked } from '../scripts/causes.mjs';
import { habits } from '../scripts/habits.mjs';
import { slipped } from '../scripts/stages.mjs';
import { passedByAi, stagesOf } from '../scripts/waits.mjs';

const levels = [2, 4, 8], n = [30, 30, 30], at = (h) => `2026-03-03T${String(h).padStart(2, '0')}:00:00Z`, ms = (h) => Date.parse(at(h));
const pr = (x) => ({ opened: at(9), events: [], reviews: [['APPROVED', at(15)]], ai: null, ...x });

test('a first review that takes a quarter longer than it did is slowing down, even on target', () => {
  assert.ok(slipped({ p: [2.6, 3.6, 3.9], levels, first: true, n }));
  assert.ok(!slipped({ p: [3.5, 3.6, 3.9], levels, first: true, n }), 'about the same');
  assert.ok(!slipped({ p: [1, 1, 2], levels, first: true, n }), 'still as quick as it gets');
  assert.ok(!slipped({ p: [2.6, 3.6, 3.9], levels, first: true, n: [30, 30, 2] }), 'too few to say');
  assert.ok(!slipped({ p: [null, 3, 5], levels, first: true, n }));
});
test('a slower approval or merge matters only once it is past its target', () => {
  assert.ok(!slipped({ p: [2.6, 3, 3.9], levels, first: false, n }));
  assert.ok(slipped({ p: [2.6, 3, 5], levels, first: false, n }));
});
test('nobody waits for a person until the author has finished with what AI said', () => {
  const s = stagesOf(pr({ ai: at(10) }), at(16), 0, [ms(8), ms(12)]);
  assert.equal(s.fix, 3); assert.equal(s.work.review, 3); assert.equal(s.fix + s.review + s.approve + s.merge, 7);
});
test('with no AI review the wait starts when the pull request is ready, whatever was committed after', () => {
  const s = stagesOf(pr({}), at(16), 0, [ms(12)]);
  assert.equal(s.fix, 0); assert.equal(s.work.review, 6);
});
test('a change made after a person was asked does not restart the wait', () => {
  const s = stagesOf(pr({ ai: at(10), events: [['asked', at(11)]] }), at(16), 0, [ms(13)]);
  assert.equal(s.work.review, 5); assert.equal(s.work.unasked, 1);
});
test('the wait to merge starts at the last change after approval', () => {
  const s = stagesOf(pr({ reviews: [['APPROVED', at(10)]] }), at(16), 0, [ms(14)]);
  assert.equal(s.work.approve, 4); assert.equal(s.work.merge, 2);
});
test('an AI reviewer that leaves only a passing check has reviewed the change, and one that skipped it has not', () => {
  assert.ok(passedByAi([['CodeRabbit', 'SUCCESS', 'Review completed']]));
  assert.ok(!passedByAi([['CodeRabbit', 'SUCCESS', 'Review skipped']]));
  assert.ok(!passedByAi([['build', 'SUCCESS', ''], ['Cursor Bugbot', 'FAILURE', '']]));
});
test('taking in the main branch after approval is routine, so it is no recommendation', () => {
  const keys = Array.from({ length: 30 }, (_, i) => `0#${i}`), prs = Object.fromEntries(keys.map((k, i) => [k, { mergedAt: at(16), owner: i % 3, repo: 0, lines: 10 }]));
  const R = Object.fromEntries(keys.map((k) => [k, pr({ ai: at(10), clean: false })])), raw = new Map(keys.map((k) => [k, { files: [], commits: [['a', "Merge branch 'main' into x", [['p', '', '', at(15)]]]] }]));
  assert.ok(!habits({ rows: keys.map((k) => [k, 'A']), prs, raw, R, X: null, people: 3 }).some((h) => h.id === 'conflicts'));
});
test('the cause that nothing is wrong is always offered, last', () => {
  const l = [['On purpose', 's', 'flag', 'means', '', 'c'], ...['a', 'b', 'c', 'd'].map((x) => [x, 's', 'flag', null, '', 'c'])];
  assert.deepEqual(ranked(l, {}, {}).map((x) => x[0]), ['a', 'b', 'c', 'On purpose']);
  assert.deepEqual(ranked(l, {}, {}, 4).map((x) => x[0]), ['a', 'b', 'c', 'd', 'On purpose']);
});
test('the action on output counts slower reviews as a lead only when they slowed by a quarter', () => {
  const causes = JSON.parse(readFileSync(new URL('../advice.json', import.meta.url), 'utf8')), all = causes.fewer.causes;
  const seen = ranked(all, { slowed: { from: 2.6, to: 3.9, span: 30 }, ahead: false }, causes.tests);
  assert.match(seen[0][0], /Finished work waits longer/);
  assert.ok(!seen.some((x) => /planned and ready/.test(x[0])), 'plans were ready, so that cause is out');
  assert.ok(seen.some((x) => /slower time of year/.test(x[0])));
});
