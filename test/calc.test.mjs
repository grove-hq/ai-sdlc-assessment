import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DAY_HOURS, RECENT_DAYS, kindShares } from '../scripts/lib.mjs';
import { SPARE, ASKED, LINE, PLAN_LINES } from '../scripts/stages.mjs';

const page = readFileSync('templates/report.html', 'utf8'), calc = page.slice(page.indexOf('const CALC={'), page.indexOf('const calcOf='));

test('every measure says how it is worked out', () => {
  for (const id of ['bets', 'parts', 'rework', ...LINE.map((x) => x.id)]) assert.match(calc, new RegExp(`^${id}:`, 'm'), id);
});
test('what it says about plans is the rule the scripts use', () => {
  assert.equal(SPARE, 1); assert.ok(calc.includes(`Misses at most one of ${ASKED.length} questions`));
  assert.ok(calc.includes(`with ${PLAN_LINES} changed lines or more`));
});
test('what it says about fixes is the rule the scripts use', () => {
  const lines = readFileSync('scripts/stages.mjs', 'utf8').match(/FIXED_LINES = (\d+)/)[1];
  assert.ok(calc.includes(`at least ${lines} of its lines`));
});
test('what it says about time and recent code is the rule the scripts use', () => {
  assert.equal(DAY_HOURS, 8); assert.ok(calc.includes('A builder-day is 8 clock hours'));
  assert.ok(calc.includes(`merged in the ${RECENT_DAYS} days before`));
});
test('each sum on the page comes to the figure above it, in every period', () => {
  const D = JSON.parse(page.slice(page.indexOf('/*DATA*/') + 8, page.indexOf('/*END*/')).trim().replace(/^const DATA\s*=\s*/, '').replace(/;$/, ''));
  let seen = 0;
  D.line.at.forEach((at, t) => {
    const S = D.when.sums[t], is = (id, v, digits) => { const s = at.stages.find((x) => x.id === id); if (s.k === 'none') return; seen++; assert.ok(Math.abs(v - parseFloat(s.big)) <= (digits ? 0.0501 : 0.501), `${id} in ${t}: ${v} against ${s.big}`); };
    const sum = (id) => at.stages.find((x) => x.id === id).sum || [];
    is('ready', (100 * S.fresh) / S.days); is('out', S.out[0] / S.out[1] / S.out[2], 1);
    is('plan', (100 * sum('plan')[0]) / sum('plan')[1]); is('par', sum('par')[0] / sum('par')[1], 1); is('test', (100 * sum('test')[0]) / sum('test')[1]);
    if (sum('stock').length) is('stock', sum('stock')[0] / sum('stock')[1], 1);
    if (D.rewritten?.exact[t] != null) { seen++; assert.ok(Math.abs((100 * S.code[0]) / S.code[1] - D.rewritten.exact[t]) <= 0.0501, `rework in ${t}`); }
  });
  assert.ok(seen > 15, `only ${seen} figures checked`);
});
test('the kinds of work add up to 100, in whole numbers', () => {
  for (const days of [[69.8, 15.1, 10.6, 4.5], [1, 1, 1, 0], [50.5, 33.3, 16.2, 0], [0, 0, 0, 7], [33.5, 33.5, 16.5, 16.5]]) {
    const S = kindShares(['new', 'invest', 'lights', 'rework'].map((k, i) => [k, days[i]])), all = days.reduce((a, b) => a + b);
    assert.equal(Object.values(S).reduce((a, b) => a + b), 100);
    Object.values(S).forEach((v, i) => assert.ok(Math.abs(v - (100 * days[i]) / all) < 1.01));
  }
});
