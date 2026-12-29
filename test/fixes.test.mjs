import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { toRead } from '../scripts/fixes.mjs';

const words = (k) => ({ 1: { title: 'Old code', body: '' }, 2: { title: 'Add totals', body: 'Adds the totals.' }, 3: { title: 'Fix totals', body: '' } })[k];

/** One file: #1 wrote the first lines, #2 added the totals, and #3 changed lines of both. */
function setUp() {
  const top = mkdtempSync(join(tmpdir(), 'fixes-')), d = join(top, 'clones', 'acme__app.git');
  mkdirSync(d, { recursive: true });
  const run = (...a) => execFileSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when } }).trim();
  let when = '2026-01-01T12:00:00Z';
  run('init', '-q'); run('remote', 'add', 'origin', 'https://github.com/acme/app.git');
  run('commit', '-q', '--allow-empty', '-m', 'start');
  const prs = {};
  const land = (n, day, text) => { when = `2026-01-${day}T12:00:00Z`; writeFileSync(join(d, 'app.js'), text); run('add', '.'); run('commit', '-q', '-m', `pr ${n}`); prs[n] = { key: String(n), repo: 0, number: n, period: 0, merge: run('rev-parse', 'HEAD'), merged: when.slice(0, 10), mergedAt: when, mergeParents: 1, oids: [], heads: [], title: `pr ${n}` }; };
  land(1, '02', 'const rate = 1;\nconst name = "a";\nconst x = 0;\nconst y = 0;\nconst z = 0;\n');
  land(2, '05', 'const rate = 1;\nconst name = "a";\nconst x = 0;\nconst y = 0;\nconst z = 0;\nconst total = a - b;\n');
  land(3, '09', 'const rate = 2;\nconst name = "a";\nconst x = 0;\nconst y = 0;\nconst z = 0;\nconst total = a + b;\n');
  return { top, prs, read: (o = {}) => toRead({ pairs: [['2', '3']], prs, repos: ['acme/app'], from: '2026-01-01', dir: top, words, ...o }) };
}

test('a pair shows what replaced the first one\'s lines, and marks only the lines it wrote', async () => {
  const t = setUp();
  try {
    const text = await t.read();
    assert.match(text, /^## 2\t3$/m);
    assert.match(text, /^ +-! const total = a - b;$/m);
    assert.match(text, /^ +\+  const total = a \+ b;$/m);
    assert.doesNotMatch(text, /-! const rate/); // #1 wrote that line
    assert.match(text, /Adds the totals\./);
  } finally { rmSync(t.top, { recursive: true, force: true }); }
});

test('without the code, the pair is still there to be read by its words', async () => {
  const t = setUp();
  try { t.prs[3].merge = null; const text = await t.read(); assert.match(text, /^## 2\t3$/m); assert.match(text, /could not be read: go by the words/); }
  finally { rmSync(t.top, { recursive: true, force: true }); }
});
