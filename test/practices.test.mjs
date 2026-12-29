// practices.mjs on a clone made without file contents: it has to fetch them in one go, and say so when it could not read something.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const CLONE = new URL('../scripts/clone.mjs', import.meta.url).href;
const SCRIPT = fileURLToPath(new URL('../scripts/practices.mjs', import.meta.url)), CHANGES = 12;

// A repository with twelve changes, one of which switches a check off, and a stand-in for `gh` that clones it and knows nothing else.
function setUp() {
  const top = mkdtempSync(join(tmpdir(), 'kit-')), src = join(top, 'acme', 'app'), run = join(top, 'run'), bin = join(top, 'bin');
  for (const d of [src, run, bin]) mkdirSync(d, { recursive: true });
  const g = (...a) => execFileSync('git', ['-c', 'user.name=A', '-c', 'user.email=a@example.com', ...a], { cwd: src, encoding: 'utf8' }).trim();
  g('init', '-q'); g('config', 'uploadpack.allowFilter', 'true'); g('config', 'uploadpack.allowAnySHA1InWant', 'true');
  writeFileSync(join(src, 'package.json'), '{}'); g('add', '.'); g('commit', '-qm', 'start');
  const prs = {};
  for (let i = 1; i <= CHANGES; i++) {
    writeFileSync(join(src, `f${i}.ts`), i === 5 ? 'one();\n// @ts-ignore\ntwo();\n' : `go(${i});\n`);
    writeFileSync(join(src, `n${i}.md`), 'write eslint-disable to switch it off\n');
    g('add', '.'); g('commit', '-qm', `change ${i}`);
    prs[i] = { key: String(i), number: i, repo: 0, period: 0, owner: 'b1', rollup: false, mergedAt: `2026-01-${String(i + 10)}T00:00:00Z`, merge: g('rev-parse', 'HEAD') };
  }
  writeFileSync(join(run, 'prepared.json'), JSON.stringify({ config: { repos: ['acme/app'] }, prs }));
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\nif [ "$1" = repo ]; then exec git clone --quiet --bare --filter=blob:none "file://${src}" "$4"; fi\necho '{"data":{"repository":{}}}'\n`);
  chmodSync(join(bin, 'gh'), 0o755);
  const go = (env = {}) => spawnSync(process.execPath, [SCRIPT, '--run', run], { cwd: top, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, ...env } });
  const together = (n) => Promise.all(Array.from({ length: n }, () => new Promise((z) => { spawn(process.execPath, ['--input-type=module', '-e', `import { cloneOf } from ${JSON.stringify(CLONE)}; process.exit((await cloneOf('acme/app', ${JSON.stringify(run)})) ? 0 : 1);`], { cwd: top, stdio: 'ignore', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } }).on('close', z); })));
  return { top, src, run, go, together, read: () => JSON.parse(readFileSync(join(run, 'practices.json'), 'utf8')) };
}

test('the contents of every change are downloaded together, not one change at a time', () => {
  const t = setUp(), trace = join(t.top, 'trace');
  try {
    const r = t.go({ GIT_TRACE: trace });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(t.read().off, { 5: ['@ts-ignore'] });
    const fetches = readFileSync(trace, 'utf8').split('\n').filter((l) => /trace: (built-in|run_command|exec): .*\bfetch\b.*--stdin/.test(l) && /built-in/.test(l)).length;
    assert.ok(fetches > 0 && fetches <= 2, `${fetches} downloads for ${CHANGES} changes`);
    assert.doesNotMatch(r.stdout, /SKIPPED/);
  } finally { rmSync(t.top, { recursive: true, force: true }); }
});

test('a read that could not be made is said out loud', () => {
  const t = setUp();
  try {
    // With the repository gone after the clone, git can't download any file contents.
    assert.equal(t.go().status, 0);
    rmSync(join(t.run, 'clones'), { recursive: true, force: true });
    execFileSync('git', ['clone', '--quiet', '--bare', '--filter=blob:none', `file://${t.src}`, join(t.run, 'clones', 'acme__app.git')]);
    rmSync(t.src, { recursive: true, force: true });
    const r = t.go();
    assert.match(r.stdout, /^SKIPPED: could not read acme\/app \(which changes switched a check off\)/m);
    assert.equal(t.read().repos[0].offUnread, 1);
  } finally { rmSync(t.top, { recursive: true, force: true }); }
});

test('scripts that start together share one whole clone', async () => {
  const t = setUp();
  try {
    assert.deepEqual(await t.together(3), [0, 0, 0]);
    assert.deepEqual(readdirSync(join(t.run, 'clones')), ['acme__app.git']);
    assert.equal(t.go().status, 0);
    assert.deepEqual(t.read().off, { 5: ['@ts-ignore'] });
  } finally { rmSync(t.top, { recursive: true, force: true }); }
});
