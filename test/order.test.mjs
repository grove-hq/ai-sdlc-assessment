import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FINISH, finishFirst, holdsMore, reviewsAre } from '../scripts/order.mjs';
import { valueOf } from '../scripts/value.mjs';

const page = readFileSync(new URL('../scripts/page.mjs', import.meta.url), 'utf8');
const rank = (s) => (t) => (['bad', 'near'].indexOf(s[t]) + 3) % 3;

test('slow reviews are backed up only when they are Poor, getting longer, or work is piling up', () => {
  assert.equal(reviewsAre({ k: 'bad', p: [30, 20, 18] }), 'backed');
  assert.equal(reviewsAre({ k: 'near', p: [4, 4.6, 5] }), 'backed');
  assert.equal(reviewsAre({ k: 'near', p: [4.9, 5.1, 4.2], pile: true }), 'backed');
  assert.equal(reviewsAre({ k: 'near', p: [4.9, 5.1, 4.2] }), 'slow');
  assert.equal(reviewsAre({ k: 'near', p: [null, 5, 9] }), 'slow', 'no first period to hold it against');
});
test('reviews on target, already back on it, or never scored hold nothing back', () => {
  for (const k of ['good', 'great', 'none']) assert.equal(reviewsAre({ k, p: [1, 2, 3], pile: true }), 'fine', k);
  assert.equal(reviewsAre({ k: 'near', eased: { k: 'good' }, p: [29, 5, 3] }), 'fine');
});
test('more at once waits for slow reviews, and for fixes only when they are Poor', () => {
  assert.equal(holdsMore('slow', 'bad'), 'review');
  assert.equal(holdsMore('backed', 'good'), 'review');
  assert.equal(holdsMore('fine', 'bad'), 'test');
  for (const k of ['near', 'good', 'great', 'none']) assert.equal(holdsMore('fine', k), '', k);
});
test('of equal scores the stage closest to merged goes first, and nothing outside delivery moves', () => {
  const s = Object.fromEntries(FINISH.map((t) => [t, 'near'])), was = ['plan', 'strategy', 'ready', 'par', 'build', 'test', 'review', 'rework'];
  assert.deepEqual(finishFirst(was, { lead: 'plan', rank: rank(s), holds: '' }), ['plan', 'strategy', 'ready', 'review', 'test', 'build', 'par', 'rework']);
  assert.deepEqual(finishFirst(was, { lead: 'plan', rank: rank({ ...s, par: 'bad' }), holds: '' }).filter((t) => FINISH.includes(t)), ['par', 'review', 'test', 'build'], 'a lower score still goes first');
  assert.equal(finishFirst(was, { lead: 'plan', rank: rank({ ...s, par: 'bad' }), holds: 'review' }).at(-1), 'par');
  assert.equal(finishFirst(['build', 'strategy', 'par', 'review'], { lead: 'build', rank: rank(s), holds: 'review' })[0], 'build');
});
test('a Fair review is as big as any other Fair stage of delivery', () => {
  const near = Number(/steps = \{ bad: \d+, near: (\d+) \}/.exec(page)[1]), wait = /\[0, (\d+), (\d+)\]\[waitOff\(s\)\]/.exec(page);
  assert.equal(Number(wait[1]), near);
});
test('the headline says to speed up reviews only while they are over their target', () => {
  const rules = JSON.parse(readFileSync(new URL('../benchmarks.json', import.meta.url), 'utf8')).value, says = (over) => valueOf({ bets: [{ share: 60, want: 60, fresh: 160 }], merged: 647, weeks: 90 / 7, fresh: 60, freshGoal: 60, back: 5, judged: 200, rate: 9.3, shown: true, clear: null, rules, ...over }), text = (o) => says(o).parts.at(-1)[2];
  assert.match(text({}), /^Have each builder run more at once\./);
  assert.match(text({ slow: true }), /^Speed up reviews, so each builder can run more at once\./);
  assert.match(text({ slow: true, clear: false }), /^Write clearer plans and speed up reviews, so more can run at once\./);
  assert.equal(says({ slow: true }).to, says({}).to, 'the figure stays the same');
});

test('the line at the top of Delivery talks about reviews in working hours, like the score', () => {
  const report = readFileSync(new URL('../templates/report.html', import.meta.url), 'utf8');
  assert.doesNotMatch(report, /late on a Friday or at the weekend/);
  assert.match(report, /of the wait for a first review came /);
});
