import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { levelsOf, saysStart, score, shownStages, startWith, tell } from '../scripts/stages.mjs';

const B = JSON.parse(readFileSync('benchmarks.json', 'utf8')), L = levelsOf(B, 'early'), on = { merges: true };
const window = (weeks) => ({ days: 90, fresh: 70, perDay: 5, out: 5, built: 0, judged: 0, waitingOn: 0, ...(weeks != null && { stock: { plans: weeks * 10, pace: 10, weeks, since: '2026-11-25' } }) });
const at = (weeks) => score(window(weeks), L, on).stock;

test('ready plans have a range to be in, and too many is as wrong as too few', () => {
  assert.deepEqual([0, 0.1, 0.2, 0.4, 0.5, 1.5, 2, 2.1, 4, 4.1].map((v) => at(v).k), ['bad', 'bad', 'near', 'near', 'good', 'good', 'good', 'near', 'near', 'bad']);
  assert.deepEqual([0.1, 1, 3, 5].map((v) => !!at(v).over), [false, false, true, true]);
});
test('a team whose tracker keeps no ready day never sees the measure', () => {
  assert.ok(!shownStages({ all: window(null) }).some((x) => x.id === 'stock'));
  assert.ok(shownStages({ all: window(1) }).some((x) => x.id === 'stock'));
  assert.equal(at(null).k, 'none');
  assert.notEqual(startWith(score(window(null), L, on))?.id, 'stock');
});
test('dates before the record starts say so', () => {
  const m = window(null); assert.equal(tell('stock', m, score(m, L, on), L).label, 'No record yet');
});
test('on target it is never what to work on next', () => {
  assert.notEqual(startWith(score(window(1), L, on))?.id, 'stock');
  assert.equal(tell('stock', window(1), score(window(1), L, on), L).label, 'On target');
});
test('the headline works from the shown stages alone, which leave ready plans out', () => {
  assert.equal(saysStart({ id: 'par', mark: 'Start here' }, { ready: {}, plan: {}, par: {}, build: {}, test: {}, review: {}, out: {} }), 'Each builder has too little in progress at once.');
});
