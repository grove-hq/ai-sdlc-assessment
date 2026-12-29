import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('the review chart shows how long pull requests took when no part shown is as slow as the score', () => {
  const page = read('scripts/page.mjs');
  assert.match(page, /parts\[0\]\[1\] >= 0\.8 \* slowest\(h\) \? even\(/);
  assert.match(page, /'Within an hour', 0, 1\], \['1 to 8 hours', 1, 8\], \['8 to 24 hours', 8, 24\], \['Over a day', 24, Infinity\]/);
});

test('every line the scripts print for the agent to act on is explained in the guide', () => {
  const guide = read('guide/run.md');
  for (const [file, word] of [['scripts/page.mjs', 'UNANSWERED'], ['scripts/plans.mjs', 'ASK'], ['scripts/prepare.mjs', 'LABELLERS']]) {
    assert.ok(read(file).includes(`\`${word}: `), `${file} prints ${word}`);
    assert.ok(guide.includes(`\`${word}\``), `guide/run.md explains ${word}`);
  }
});
