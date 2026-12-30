// Review speed has one rule: the working hours from ready to merged, whoever reviews.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { benchmarks } from '../scripts/lib.mjs';
import { levelsOf, lineFor, slipped, stageFindings, stuckAt } from '../scripts/stages.mjs';
import { waitOf } from '../scripts/waits.mjs';

const day = (d, h) => `2026-03-0${d}T${String(h).padStart(2, '0')}:00:00Z`, ms = (t) => Date.parse(t); // 2 March 2026 is a Monday
const pr = (x) => ({ opened: day(3, 9), events: [], reviews: [], ai: null, ...x }), of = (x, merged, commits = []) => waitOf(pr(x), merged, 0, commits.map(ms));
const B = benchmarks('.', []), L = levelsOf(B, 'early').review;

test('the same work takes the same time whoever reviewed it', () => {
  const merged = day(3, 16), totals = [{}, { ai: day(3, 10) }, { reviews: [['APPROVED', day(3, 12)]] }, { ai: day(3, 10), reviews: [['COMMENTED', day(3, 12)], ['APPROVED', day(3, 14)]] }].map((x) => of(x, merged).total);
  assert.deepEqual(totals, [7, 7, 7, 7]);
});
test('nights and weekends do not count, for people or for AI', () => {
  assert.equal(of({ opened: day(6, 16) }, '2026-03-09T10:00:00Z').total, 2, 'Friday at 4 to Monday at 10');
});
test('the parts add up to the whole, and each lands where the time went', () => {
  const both = of({ ai: day(3, 10), reviews: [['COMMENTED', day(3, 13)], ['APPROVED', day(3, 15)]] }, day(3, 16), [day(3, 11)]);
  assert.deepEqual(both.parts, { fix: 2, review: 2, approve: 2, merge: 1 }); assert.equal(both.approved, true);
  const ai = of({ ai: day(3, 10) }, day(3, 16), [day(3, 12)]);
  assert.deepEqual(ai.parts, { fix: 3, review: 0, approve: 0, merge: 4 }); assert.equal(ai.approved, false);
  assert.deepEqual(of({}, day(3, 16)).parts, { fix: 0, review: 0, approve: 0, merge: 7 });
  assert.deepEqual(of({ reviews: [['COMMENTED', day(3, 12)]] }, day(3, 16)).parts, { fix: 0, review: 3, approve: 0, merge: 4 }, 'a person looked and nobody approved');
});

const window = (over) => ({ days: 40, perDay: 2, plans: 0, read: null, stock: null, built: 60, build: 3, judged: 0, waitingOn: 0, fresh: 70, out: 4.6, real: 4.6, code: 900, from: { plan: 0, ticket: 0 }, sums: { review: [60] }, wait: 9, spent: { fix: 10, review: 50, approve: 25, merge: 15 }, unsigned: 0, ...over });
const behind = (who) => ({ seen: { n: 60, ai: who[0] + who[2], person: who[0] + who[1], who } });
const review = (m, i = 0) => lineFor({ all: m, p: [m, m, m], weeks: {} }, { B, stage: 'early', on: { merges: true, times: true, rework: false }, bets: null, goal: null, names: { areaName: String, kindName: String } })[i].stages.find((s) => s.id === 'review');

test('every team gets a score, on one scale, whoever reviews', () => {
  for (const who of [[80, 20, 0, 0], [0, 100, 0, 0], [15, 5, 70, 10], [30, 10, 40, 20], [0, 0, 100, 0], [0, 0, 0, 100]]) {
    const s = review(window({ behind: behind(who) }));
    assert.equal(s.label, 'Room to grow', String(who)); assert.equal(s.big, '9 working hours'); assert.deepEqual(s.steps, ['Up to 7 hours', 'Up to 14 hours', 'Up to 27 hours', 'Over 27 hours']);
  }
  for (const [h, label] of [[7.4, 'Exceptional'], [7.6, 'Room to grow'], [14.4, 'Room to grow'], [27.4, 'Fair'], [27.6, 'Poor']]) assert.equal(review(window({ wait: h, behind: behind([50, 50, 0, 0]) })).label, label, String(h));
  assert.equal(review(window({ built: 8, wait: 9 })).label, 'Too few to say');
});
test('the page shows where the time went and who reviewed it, and never a row with nothing in it', () => {
  const s = review(window({ spent: { fix: 0, review: 60, approve: 0, merge: 40 }, behind: behind([0, 90, 0, 10]) }));
  const [went, who] = s.digs;
  assert.deepEqual(went.bars.map((b) => b[0]), ['Waiting for a person', 'Waiting to merge']);
  assert.deepEqual(who.bars.map((b) => b[0]), ['Only a person', 'Nobody']);
  assert.ok(s.digs.every((d) => !d.way), 'no table of steps');
});
test('the lines are the published step targets added up, the same at every company size', () => {
  assert.deepEqual(L, [2 + 4 + 1, 4 + 8 + 2, 8 + 16 + 3]);
  for (const stage of ['growth', 'established']) assert.deepEqual(levelsOf(B, stage).review, L);
});
test('one finding covers a slow review, and its card is about the part that took the most', () => {
  const type = (m) => stageFindings([review(window({ wait: 20, behind: behind([50, 50, 0, 0]), ...m }))])[0].type;
  assert.equal(type({}), 'review');
  assert.equal(type({ spent: { fix: 10, review: 20, approve: 60, merge: 10 } }), 'approve');
  assert.equal(type({ spent: { fix: 10, review: 20, approve: 10, merge: 60 } }), 'merge');
  assert.equal(type({ spent: { fix: 10, review: 20, approve: 10, merge: 60 }, unsigned: 45 }), 'aiwait', 'most of it was never approved, so it is not approved work that waits');
  assert.equal(type({ spent: { fix: 70, review: 20, approve: 10, merge: 0 } }), 'aiwait');
  assert.equal(stuckAt({ spent: null }), null);
});
test('a wait that got a quarter longer is slowing down, unless it is still Exceptional', () => {
  const n = [30, 30, 30];
  assert.ok(slipped({ p: [8, 9, 11], levels: L, n }));
  assert.ok(!slipped({ p: [8, 8, 9], levels: L, n }), 'about the same');
  assert.ok(!slipped({ p: [3, 4, 6], levels: L, n }), 'still as quick as it gets');
  assert.ok(!slipped({ p: [8, 9, 11], levels: L, n: [30, 30, 2] }), 'too few to say');
  assert.ok(!slipped({ p: [null, 9, 11], levels: L, n }));
});
test('nothing is left of the old rules', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  for (const f of ['scripts/page.mjs', 'scripts/numbers.mjs', 'scripts/stages.mjs', 'scripts/causes.mjs', 'scripts/lib.mjs', 'guide/story.md']) assert.doesNotMatch(read(f), /wait\.(review|approve|merge)\b(?!\.share)|REVIEWED = 50|aiOnly/, f);
  assert.doesNotMatch(read('templates/report.html').replace(/\/\*DATA\*\/[\s\S]*?\/\*END\*\//, ''), /stepGrid|weekWay|limits\.review\[/);
});
