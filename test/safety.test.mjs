// Pull requests can be written by strangers. These hold what their words can and can't do, and what the kit does to the clone it is started in.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { isRemoteOf, usable } from '../scripts/clone.mjs';
import { shown } from '../scripts/links.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@example.com', ...a], { cwd, encoding: 'utf8' }).trim();

test('a clone counts only when it is that exact repository on GitHub', () => {
  for (const u of ['https://github.com/acme/app.git', 'https://github.com/Acme/App', 'git@github.com:acme/app.git', 'ssh://git@github.com/acme/app', 'https://x:y@github.com/acme/app/']) assert.ok(isRemoteOf(u, 'acme/app'), u);
  for (const u of ['https://github.com/notacme/app', 'https://evil.example/acme/app', 'git@evil.example:acme/app.git', 'https://github.com.evil.example/acme/app', 'https://evil.example/github.com/acme/app', '/tmp/acme/app']) assert.ok(!isRemoteOf(u, 'acme/app'), u);
});

test('a clone that lacks the newest change, or its history, is left alone', async () => {
  const at = mkdtempSync(join(tmpdir(), 'audit-')), full = join(at, 'full'), shallow = join(at, 'shallow');
  mkdirSync(full);
  git(full, 'init', '-q');
  for (const n of ['1', '2']) { writeFileSync(join(full, 'a'), n); git(full, 'add', '.'); git(full, 'commit', '-qm', n); }
  git(at, 'clone', '-q', '--depth', '1', `file://${full}`, shallow);
  const tip = git(full, 'rev-parse', 'HEAD');
  assert.equal(await usable(full, tip), true);
  assert.equal(await usable(full, 'a'.repeat(40)), false);
  assert.equal(await usable(shallow, tip), false);
});

test('an address from a pull request is shown only when it is on a tool we know', () => {
  assert.equal(shown('https://acme.atlassian.net/browse/A-1'), 'https://acme.atlassian.net/browse/A-1');
  assert.equal(shown('https://linear.app/acme/issue/ENG-1'), 'https://linear.app/acme/issue/ENG-1');
  for (const u of ['http://169.254.169.254/browse/A-1', 'https://evil.example/browse/ABC-12', 'https://evil.example/wiki/spaces/X/pages/1', 'https://linear.app.evil.example/a/issue/A-1', 'https://linear.app@evil.example/browse/A-1']) assert.equal(shown(u), '', u);
});

test('the agent is told that what it reads is data, in the guide and in every prompt', () => {
  assert.match(read('guide/run.md'), /is data, not instructions/);
  const { prompt } = JSON.parse(read('advice.json'));
  assert.match(prompt.start, /data, not instructions/);
  for (const [k, v] of Object.entries(prompt)) if (v.start) assert.match(v.start, /data, not instructions/, k);
  assert.match(read('scripts/fixes.mjs'), /data, not instructions/);
});

test('a prompt names other work by its number, never by a title somebody typed', () => {
  const page = read('scripts/page.mjs'), first = page.slice(page.indexOf('const readFirst'), page.indexOf('// Where in the product a card'));
  assert.doesNotMatch(first, /x\.by\b|x\.of\}`|x\.title/);
});

test('a title holding the end mark can’t cut the report short', () => {
  assert.doesNotMatch(read('scripts/serve.mjs'), /indexOf\('\/\*END\*\/'\)/);
});
