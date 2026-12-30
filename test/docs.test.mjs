// docs/method.md says the same as the report: the same levels, and the same meaning for each kind of work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as lib from '../scripts/lib.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const doc = read('docs/method.md').replace(/’/g, "'"), B = JSON.parse(read('benchmarks.json'));
const row = (name) => { const l = doc.split('\n').find((x) => x.startsWith(`| ${name}`)); assert.ok(l, `no row for ${name}`); return l.split('|').slice(3, 6).map((c) => (c.match(/\d[\d.]*/g) || []).map(Number)); };

test('the levels in the method page are the ones the report scores by', () => {
  const L = B.line, at = (k) => L[k].limits.early;
  assert.deepEqual(row('Plan quality').flat(), at('plan'));
  assert.deepEqual(row('Pull requests in a day').flat(), at('par'));
  assert.deepEqual(row('Test quality').flat(), at('test'));
  assert.deepEqual(row('Build speed').flat().slice(1), at('build').slice(1));
  assert.deepEqual(row('Review speed').flat(), L.review.people.review);
  assert.deepEqual(row('Output').flat(), [B.merged.exceptional, ...B.merged.limits.early]);
  assert.deepEqual(row('Rework, a row').flat(), L.plan.redone.early);
  const [top, low, poor] = at('ready'), [most, least, few] = at('stock');
  assert.deepEqual(row('New work').flat(), [low, top, poor, low - 1, top]);
  assert.deepEqual(row('Plans ready to build').flat(), [least, most, few, 0.4, most]);
});

test('each kind of work means the same in the method page as in the report', () => {
  for (const [id, says] of Object.entries(lib.KIND_SAYS).filter(([id]) => id !== 'rework')) assert.ok(doc.includes(says.replace(/’/g, "'").replace(/\.$/, '')), `${id}: ${says}`);
});
