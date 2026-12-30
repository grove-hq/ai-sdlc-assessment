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


test('the tool goes by one name, and its first mention spells out SDLC', () => {
  const at = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  for (const f of ['README.md', 'NOTICE', 'package.json', 'advice.json', 'templates/report.html', 'templates/pull-requests.html', 'scripts/bundle.mjs', 'docs/method.md', 'docs/options.md', 'docs/cost.md']) assert.doesNotMatch(at(f), /software[ -]factory[ -]audit/i, f);
  assert.match(at('README.md'), /AI software development lifecycle \(SDLC\) assessment/);
  assert.match(at('templates/report.html'), /AI software development lifecycle \(SDLC\) assessment/);
});
