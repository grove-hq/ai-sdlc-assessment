import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('every blank in what an action asks the agent to look at is one the page fills', () => {
  const page = read('scripts/page.mjs'), at = page.indexOf('blanks = (t) => t.replace('), filled = page.slice(at, page.indexOf('?? \'\'', at));
  for (const [topic, a] of Object.entries(JSON.parse(read('advice.json')))) for (const [, name] of String(a?.look ?? '').matchAll(/\{(\w+)\}/g)) assert.match(filled, new RegExp(`\\b${name}:`), `${topic} asks for {${name}}`);
});

test('a shared report copies its prompts, so the answer comes back where the reader pastes them', () => {
  const report = read('templates/report.html');
  assert.doesNotMatch(report, /sendToClaude|use\?\.\('comments'\)/);
  assert.match(report, /navigator\.clipboard\.writeText/);
  assert.doesNotMatch(read('guide/run.md'), /`comments` capability as/);
});

test('a click anywhere on a measure\u2019s card opens it, not only on its title', () => {
  const report = read('templates/report.html');
  assert.match(report, /go=t\('\[data-go\]'\)\|\|\(!t\('a,button,summary'\)&&t\('\.sums article'\)\?\.querySelector\('\[data-go\]'\)\)/);
  assert.match(report, /\.sums article,\.sums article \[data-tip\]\{cursor:pointer\}/);
});

test('a closed card about upkeep or platform work shows its own share, as the opened one does', () => {
  assert.match(read('templates/report.html'), /if\(c\.topic==='upkeep'\|\|c\.topic==='invest'\)return\{id,big:c\.bold,unit:c\.under/);
});
