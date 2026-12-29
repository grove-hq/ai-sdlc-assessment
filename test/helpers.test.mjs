import assert from 'node:assert/strict';
import { test } from 'node:test';
import { about, shareOut } from '../scripts/helpers.mjs';

const files = (n, size = 45000) => Array.from({ length: n }, (_, i) => ({ name: String(i + 1).padStart(2, '0'), size }));

test('every file has one first reader, and a second reader is never the same helper', () => {
  for (let n = 1; n <= 60; n++) {
    const l = files(n).map((f, i) => ({ ...f, size: 20000 + ((i * 7919) % 40000) })), h = shareOut(l);
    assert.deepEqual(h.flatMap((x) => x.first), l.map((f) => f.name), `${n} files`);
    const second = h.flatMap((x) => x.second);
    assert.equal(second.length, Math.min(3, n), `${n} files`);
    assert.equal(new Set(second).size, second.length);
    for (const x of h) assert.ok(!x.second.some((f) => x.first.includes(f)));
  }
});

test('a helper gets several files, and never far more than it has room for', () => {
  assert.equal(shareOut(files(2)).length, 2);
  assert.equal(shareOut(files(8)).length, 3);
  assert.equal(shareOut(files(21)).length, 7);
  for (let n = 3; n <= 60; n++) for (const x of shareOut(files(n))) assert.ok(x.size <= 230000, `${n} files: ${x.size}`);
  assert.deepEqual(shareOut([]), []);
});

test('the estimate grows with the text to label, and with what the agent loads before it starts', () => {
  const small = about(files(2)), large = about(files(21));
  for (const a of [small, large]) assert.ok(a.light.tokens < a.heavy.tokens && a.light.dollars < a.heavy.dollars);
  for (const end of ['light', 'heavy']) assert.ok(small[end].tokens < large[end].tokens && small[end].dollars < large[end].dollars);
  assert.equal(large.helpers, shareOut(files(21)).length + 2);
});
