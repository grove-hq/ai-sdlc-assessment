import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadRun } from '../scripts/lib.mjs';

const JOB = { id: 'CALAPI', name: 'Move to the new calendar API', rows: 'Anything that switches to it.', kind: 'keep', because: 'The old API stops working in March.' };
const run = (jobs, kinds) => {
  const dir = mkdtempSync(join(tmpdir(), 'jobs-'));
  mkdirSync(join(dir, 'labels'));
  const prs = Object.fromEntries(kinds.map((_, i) => [String(i + 1), { key: String(i + 1), period: 0, owner: 'a' }]));
  writeFileSync(join(dir, 'prepared.json'), JSON.stringify({ prs }));
  writeFileSync(join(dir, 'areas.json'), JSON.stringify({ bets: [], areas: [{ id: 'BOOK', name: 'Booking', pieces: [{ id: 'SYNC', name: 'Availability sync' }] }], ...(jobs && { jobs }) }));
  writeFileSync(join(dir, 'labels', '01.tsv'), kinds.map((k, i) => [i + 1, 'BOOK', 'NONE', k, 'SYNC', k === 'new' ? 'USE' : '-'].join('\t')).join('\n'));
  const { labels, errors } = loadRun(dir);
  return { errors, got: [...labels.values()].map((l) => [l.kind, l.job]) };
};

test('every row of a big move takes the kind it was settled as', () => {
  const { errors, got } = run([JOB], ['CALAPI', 'calapi', 'fix', 'new']);
  assert.deepEqual(errors, []);
  assert.deepEqual(got, [['keep', 'calapi'], ['keep', 'calapi'], ['fix', null], ['new', null]]);
});

test('changing how it counts moves every row without a new label', () => {
  for (const kind of ['invest', 'new']) { const { errors, got } = run([{ ...JOB, kind }], ['CALAPI', 'CALAPI']); assert.deepEqual(errors, []); assert.deepEqual(got.map(([k]) => k), [kind, kind]); }
});

test('a move that no row names is an error, so it is never settled and then ignored', () => {
  assert.match(run([JOB], ['new', 'keep']).errors.join(), /no pull request was labelled CALAPI/);
});

test('a job needs a kind, a reason and an id of its own', () => {
  assert.match(run([{ ...JOB, kind: 'fix' }], ['CALAPI']).errors.join(), /must be new, keep or invest/);
  assert.match(run([{ ...JOB, because: '' }], ['CALAPI']).errors.join(), /needs an "id"/);
  assert.match(run([{ ...JOB, id: 'new' }], ['new']).errors.join(), /is a kind of work/);
  assert.match(run([JOB, JOB], ['CALAPI']).errors.join(), /used twice/);
});

test('a run with no big moves reads as before', () => {
  for (const jobs of [undefined, []]) assert.deepEqual(run(jobs, ['new', 'fix']).errors, []);
  assert.match(run([], ['CALAPI']).errors.join(), /must be new, fix, keep or invest$/);
});
