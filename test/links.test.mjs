// Links from a report to Grove's site say the click came from an assessment, and carry nothing else.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const page = readFileSync(new URL('../templates/report.html', import.meta.url), 'utf8');
const TAG = 'utm_source=ai-sdlc-assessment&utm_medium=report';
const tagged = new Function(`${page.match(/^const tagged=.*$/m)[0]}return tagged`)();

test('a link to Grove is tagged once, before the part of the page it opens', () => {
  assert.equal(tagged('https://grovehq.com/blog/software-factory#the-bottlenecks'), `https://grovehq.com/blog/software-factory?${TAG}#the-bottlenecks`);
  assert.equal(tagged('https://grovehq.com/blog/prd-template'), `https://grovehq.com/blog/prd-template?${TAG}`);
  assert.equal(tagged('https://grovehq.com'), `https://grovehq.com?${TAG}`);
});

test("a link to anyone else's site is left alone", () => {
  for (const u of ['https://github.com/o/r/pull/1#note', 'https://example.com/?to=grovehq.com', 'https://grovehq.community/a']) assert.equal(tagged(u), u);
});

test("the footer's links to Grove carry the same tag", () => {
  const links = [...page.matchAll(/href="(https:\/\/grovehq\.com[^"]*)"/g)].map((m) => m[1].replaceAll('&amp;', '&'));
  assert.equal(links.length, 2);
  for (const u of links) assert.ok(u.endsWith(`?${TAG}`), u);
});
