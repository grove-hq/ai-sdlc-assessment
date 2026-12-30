import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASKED, readClear } from '../scripts/stages.mjs';

const read = (answers, text, from = 'tracker') => {
  const dir = mkdtempSync(join(tmpdir(), 'designs-')); mkdirSync(join(dir, 'plans-to-read'));
  writeFileSync(join(dir, 'plans-to-read', '001.md'), `=== The plan ===\n\nPatients book the wrong slot. They see open slots only. ${text}\n`);
  writeFileSync(join(dir, 'plans-read.tsv'), `001\t${answers.join('\t')}\n`);
  writeFileSync(join(dir, 'plans-sample.json'), JSON.stringify({ end: 'E', big: 1, small: 0, items: [{ n: 1, from, prs: ['1'] }] }));
  const r = readClear(dir, 'E'); return { bad: r.bad, ...r.items[0] };
};
const WHY = 'Patients book the wrong slot', DONE = 'They see open slots only', SCREEN = 'A calendar shows every slot';
const four = [WHY, DONE, 'no', DONE, DONE]; // one answer short, so the design decides it

test('a design counts whatever tool it was made in, and however it is linked', () => {
  for (const d of [
    'https://www.figma.com/design/AbC123/Booking?node-id=1-2', 'https://claude.ai/design/p/9f1c', 'https://claude.ai/artifact/booking-x1', 'https://v0.app/chat/booking-x1', 'https://lovable.dev/projects/1',
    'https://www.sketch.com/s/1a', 'https://design.penpot.app/#/view/1', 'https://miro.com/app/board/uX=/', 'https://excalidraw.com/#json=1,a', 'https://a-tool-nobody-knows.example/f/22',
    '![Booking page, weekly view](https://uploads.linear.app/a/b/c.png)', '<img width="400" alt="Booking page" src="https://github.com/user-attachments/assets/1f">', '[Booking mockup](./design/booking.png)', '[a page drawn in HTML]', 'Design: Booking page, attached as booking-v2.pdf',
  ]) { const r = read([...four, d], `${SCREEN}. ${d}`); assert.deepEqual(r.bad, [], d); assert.equal(r.yes[5], true, d); assert.ok(r.clear, d); }
});
test('a caption or a link by itself is enough to copy', () => {
  const text = `${SCREEN}. ![Booking page, weekly view](https://uploads.linear.app/a/b/C.png)`;
  for (const d of ['Booking page, weekly view', 'https://uploads.linear.app/a/b/C.png']) assert.deepEqual(read([...four, d], text).bad, [], d);
  assert.match(read([...four, 'https://www.figma.com/design/made-up'], text).bad.join(), /are not in 001\.md/);
});
test('work that needs no design loses nothing', () => {
  const r = read([...four, 'not needed'], ''); assert.deepEqual(r.bad, []); assert.equal(r.yes[5], null); assert.ok(r.clear);
});
test('a design that was needed and is missing counts like any other gap', () => {
  assert.ok(!read([...four, `missing: ${SCREEN}`], `${SCREEN}.`).clear);
  assert.ok(read([WHY, DONE, DONE, DONE, DONE, `missing: ${SCREEN}`], `${SCREEN}.`).clear, 'one gap is still clear');
});
test('nobody is marked down for a design without the words that call for one', () => {
  assert.match(read([...four, 'no'], '').bad.join(), /words that describe the screen/);
  assert.match(read([...four, 'missing: a big new dashboard'], '').bad.join(), /after "missing:" are not in/);
});
test('only what is out of scope and the design can be not needed', () => {
  assert.equal(read([WHY, DONE, 'not needed', DONE, 'no', 'not needed'], '').clear, true);
  assert.equal(read(['not needed', DONE, 'no', DONE, DONE, 'not needed'], '').clear, false);
});
test('a finished description that stands in for a plan is not asked for a design', () => {
  assert.ok(read([WHY, DONE, DONE, DONE, DONE, `missing: ${SCREEN}`], `${SCREEN}.`, 'named').clear);
  assert.ok(!read([...four, 'not needed'], '', 'named').clear);
});
test('the guide asks the same questions, in the same order', () => {
  const g = readFileSync('guide/plans.md', 'utf8');
  assert.deepEqual([...g.matchAll(/^\| `(\w+)` \|/gm)].map((m) => m[1]), ASKED.map(([q]) => q));
  assert.ok(g.includes(`file<TAB>${ASKED.map(([q]) => q).join('<TAB>')}`));
});
