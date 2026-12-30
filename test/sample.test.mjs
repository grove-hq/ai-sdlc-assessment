import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Script } from 'node:vm';

const dataOf = (f) => { const h = readFileSync(new URL(`../templates/${f}`, import.meta.url), 'utf8'); return JSON.parse(h.slice(h.indexOf('/*DATA*/') + 8, h.indexOf('/*END*/')).trim().replace(/^const DATA=/, '').replace(/;$/, '')); };

test("the sample's made-up pull requests are never links to a real account", () => {
  for (const f of ['report.html', 'pull-requests.html']) assert.doesNotMatch(JSON.stringify(dataOf(f)), /https:\/\/github\.com\//, f);
});

test('the sample was built after every action got an ask of its own', () => {
  const { cards } = dataOf('report.html');
  assert.ok(cards.length && cards.every((c) => c.ask));
});

test('the biggest gains come first, and the one to start with is at the top', () => {
  const { cards, line } = dataOf('report.html'), order = ['High impact', 'Medium impact', 'Helps the actions above', 'Low impact', 'Good hygiene', 'Worth checking', 'Habits worth adding'], at = cards.map((c) => order.indexOf(c.group));
  assert.equal(line.at[0].start.card, 0);
  assert.ok(at.every((x, i) => x >= 0 && (i === 0 || x >= at[i - 1])), cards.map((c) => c.group).join(', '));
  cards.forEach((c, i) => assert.ok(c.as == null || c.as < i, `${c.title}: the action it helps comes above it`));
});

test('the script in each page can be read by a browser', () => {
  for (const f of ['report.html', 'pull-requests.html']) for (const [, code] of readFileSync(new URL(`../templates/${f}`, import.meta.url), 'utf8').matchAll(/<script(?![^>]*json)[^>]*>([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => new Script(code), f);
});
