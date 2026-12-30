import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isRecord, recordFor, recordsIn } from '../scripts/records.mjs';
import { RECORD, halvesOf, readClear } from '../scripts/stages.mjs';

test('a decision record is told apart from a plan', () => {
  for (const p of ['docs/adr/0010-one-gate.md', 'docs/decisions/0004-queue.md', 'adr-12.md']) assert.ok(isRecord(p), p);
  for (const p of ['docs/decisions/pricing.md', 'docs/specs/0010-calendar.md', 'docs/adr/README.md', 'src/adr/index.ts']) assert.ok(!isRecord(p), p);
});
test('a record named by number is found, and a number two files share is not guessed at', () => {
  assert.deepEqual(recordsIn('Slice 2 of ADR 0010, see ADR-7 and docs/adr/0010-one-gate.md. Not HADR 3.'), [10, 7]);
  assert.equal(recordFor(10, ['docs/adr/0010-one-gate.md', 'docs/adr/0011-b.md']), 'docs/adr/0010-one-gate.md');
  assert.equal(recordFor(10, ['a/adr/0010-x.md', 'b/adr/0010-y.md']), null);
});
const read = (line, file) => {
  const dir = mkdtempSync(join(tmpdir(), 'records-')); mkdirSync(join(dir, 'plans-to-read'));
  writeFileSync(join(dir, 'plans-to-read', '001.md'), file); writeFileSync(join(dir, 'plans-read.tsv'), line);
  writeFileSync(join(dir, 'plans-sample.json'), JSON.stringify({ end: 'E', big: 1, small: 0, items: [{ n: 1, from: 'tracker', prs: ['1'] }] }));
  return readClear(dir, 'E');
};
const file = `=== The plan in the tracker ===\n\nClinics phone us because patients book the wrong slot.\n\n=== ${RECORD}docs/adr/0010-a.md ===\n\nPeople at the clinic can log in once. Tokens are not shared. When a token expires, ask again. We will use one gate.\n`;
test('a record can add what is out of scope, the edge cases and the decisions to a plan', () => {
  const r = read('001\tClinics phone us because patients\tno\tTokens are not shared\tWhen a token expires, ask again\tWe will use one gate\tnot needed', file);
  assert.deepEqual(r.bad, []); assert.ok(r.items[0].clear);
});
test('a record can never say who the work is for or what they get', () => {
  assert.match(read('001\tno\tPeople at the clinic can log in once\tno\tno\tno\tnot needed', file).bad.join(), /come from a decision record/);
});
test('new work splits in two only when nearly all of it was sorted', () => {
  const row = (half, days) => ({ kind: 'new', half, days });
  assert.deepEqual(halvesOf([row('use', 6), row('base', 3), { kind: 'invest', half: '', days: 9 }]), [67, 33]);
  assert.equal(halvesOf([row('use', 6), row('', 3)]), null);
});
