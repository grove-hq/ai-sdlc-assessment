import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const dataOf = (f) => { const h = readFileSync(new URL(`../templates/${f}`, import.meta.url), 'utf8'); return JSON.parse(h.slice(h.indexOf('/*DATA*/') + 8, h.indexOf('/*END*/')).trim().replace(/^const DATA=/, '').replace(/;$/, '')); };

test("the sample's made-up pull requests are never links to a real account", () => {
  for (const f of ['report.html', 'pull-requests.html']) assert.doesNotMatch(JSON.stringify(dataOf(f)), /https:\/\/github\.com\//, f);
});

test('the sample was built after every action got an ask of its own', () => {
  const { cards } = dataOf('report.html');
  assert.ok(cards.length && cards.every((c) => c.ask));
});
