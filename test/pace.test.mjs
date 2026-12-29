import test from 'node:test';
import assert from 'node:assert/strict';
import { pace, unsettled } from '../scripts/stages.mjs';

test('two unusually busy weeks don’t make the weeks after them look like a drop', () => {
  assert.equal(pace([6, 11, 11, 6, 6, 6, 6, 6, 5.8, 5.6, 5.8, 3], 1).to, null);
});

test('a steady drop still shows, with the figure of a typical week on each side', () => {
  assert.deepEqual(pace([8, 8, 7.8, 8.2, 8, 7.9, 8, 5.5, 5.6, 5.4, 5.5, 2], 1), { before: 8, now: 5.5, to: 'down', left: 1 });
  assert.equal(pace([4, 4, 4, 4, 4, 4, 4, 6, 6, 6, 6, 1], 1).to, 'up');
});

test('the last weeks are left out until their work has had time to merge', () => {
  const quick = Array.from({ length: 50 }, () => 1), slow = [...quick.slice(0, 40), ...Array.from({ length: 10 }, () => 12)];
  assert.equal(unsettled(quick), 1);
  assert.equal(unsettled([...slow, 12]), 2);
  assert.equal(unsettled([...quick, ...Array.from({ length: 20 }, () => 30)]), null);
  assert.equal(unsettled([1, 1]), null);
});

test('with too few weeks to compare, or work that takes long to merge, it says nothing', () => {
  assert.equal(pace([8, 8, 8, 5, 5, 5, 5], 1), null);
  assert.equal(pace([8, null, 8, null, 8, null, null, 5, 5, 5, 5, 5], 1), null);
  assert.equal(pace([8, 8, 8, 8, 8, 8, 8, 5, 5, 5, 5, 5], null), null);
});
