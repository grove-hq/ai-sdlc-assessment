import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { reviewAction, slipped } from '../scripts/stages.mjs';

const { cards } = JSON.parse(readFileSync(new URL('../advice.json', import.meta.url), 'utf8'));
const title = (x) => cards[reviewAction(x)].title;

test('review that was fine over the whole window and is Fair in the last period has slipped', () => {
  assert.ok(slipped({ k: 'good' }, { k: 'near' }));
  assert.ok(!slipped({ k: 'near' }, { k: 'near' }), 'already slow over the whole window');
  assert.ok(!slipped({ k: 'good' }, { k: 'great' }), 'not slow now');
});

test('when a fifth of a slowed wait came before anyone was asked, the action is to ask sooner', () => {
  for (const unasked of [20, 21, 60]) assert.equal(title({ slip: 1, unasked, byAi: 91 }), 'Ask for a review the moment work is ready');
});

test('when less of it did, and AI reviews most work, the action is to find what the wait is for', () => {
  for (const unasked of [0, 8, 19, undefined]) assert.equal(title({ slip: 1, unasked, byAi: 40 }), 'Find what a first review waits for');
});
