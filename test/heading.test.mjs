import test from 'node:test';
import assert from 'node:assert/strict';
import { heading } from '../scripts/stages.mjs';

test('a measure is slipping when it got worse by a quarter, whichever way is worse for it', () => {
  assert.equal(heading('par', [8.4, 6.9, 5.4]), 'down');
  assert.equal(heading('build', [2.9, 3.1, 4.1]), 'down');
  assert.equal(heading('build', [4.1, 3.1, 2.9]), 'up');
  assert.equal(heading('out', [10, 11, 13]), 'up');
});

test('a small change says nothing, even when the printed figures differ', () => {
  assert.equal(heading('build', [3.4, 3.5, 3.6]), null);
  assert.equal(heading('review', [0.2, 0.3, 0.6]), null);
  assert.equal(heading('test', [4, 5, 6]), null);
  assert.equal(heading('plan', [60, 55, 45]), null);
});

test('a measure with a range to be in, or a period with too little to score, gets no word', () => {
  assert.equal(heading('ready', [40, 60, 90]), null);
  assert.equal(heading('stock', [0.5, 1, 2]), null);
  assert.equal(heading('test', [4, 8, null]), null);
  assert.equal(heading('par', [null, 5, 8]), null);
});
