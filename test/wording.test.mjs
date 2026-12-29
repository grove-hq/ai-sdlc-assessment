import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { plansLost } from '../scripts/stages.mjs';

test('a plan that was only named, and never opened, is not a plan that was found', () => {
  assert.equal(plansLost({ n: 40, from: [2, 30, 8, 0] }), true);
  assert.equal(plansLost({ n: 40, from: [4, 0, 36, 0] }), false);
  assert.equal(plansLost({ n: 0, from: [0, 0, 0, 0] }), false);
});

test('the report never says nothing was written, only that no plan was found', () => {
  for (const f of ['templates/report.html', 'advice.json', 'scripts/page.mjs']) assert.doesNotMatch(readFileSync(f, 'utf8'), /nothing written before/i, f);
});

test('a card points to another action only when that action is there', () => {
  const page = readFileSync('scripts/page.mjs', 'utf8');
  assert.match(page, /taken\.has\(parts\[0\]\.id\) \? ' and has an action of its own'/);
  assert.equal(page.split("has an action of its own'").length, 2, 'said in one place, behind that check');
});
