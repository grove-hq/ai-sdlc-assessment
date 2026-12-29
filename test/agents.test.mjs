import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { AGENT_OWNED, isDocs, isUpdater, routineBots } from '../scripts/lib.mjs';

test('work an agent wrote and merged counts, takes no builder time, and belongs to nobody', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agents-')), bot = { login: 'acme-factory', bot: true }, sam = { login: 'sam', bot: false };
  const pr = (number, author, mergedBy, name) => ({ repo: 'acme/app', number, title: `Add thing ${number}`, body: '', author, mergedBy, mergedAt: '2026-12-10T12:00:00Z', head: `b${number}`, base: 'main', merge: `m${number}`, mergeParents: 1, landed: [], commitCount: 1, issues: [], labels: [], milestone: '', files: [['src/a.js', 10, 1]],
    commits: [[`c${number}`, `Add thing ${number}`, [[name, name, `${name}@example.com`, '2026-12-10T10:00:00+01:00']]]] });
  writeFileSync(join(dir, 'config.json'), JSON.stringify({ repos: ['acme/app'], days: 90, lookback: 28, start: '2026-09-29', end: '2026-12-27', from: '2026-09-01' }));
  writeFileSync(join(dir, 'prs.jsonl'), [pr(1, sam, sam, 'sam'), pr(2, bot, bot, 'acme-factory'), pr(3, { login: 'crowdin-bot', bot: true }, bot, 'crowdin-bot'), pr(4, { login: 'dependabot', bot: true }, bot, 'dependabot'), pr(5, bot, sam, 'acme-factory')].map((p) => JSON.stringify(p)).join('\n'));
  execFileSync('node', ['scripts/prepare.mjs', '--run', dir]);
  const { prs, counts, contrib } = JSON.parse(readFileSync(join(dir, 'prepared.json'), 'utf8'));
  assert.equal(counts.counted, 3, 'the person\'s, and both the agent wrote');
  assert.equal(prs[2].owner, AGENT_OWNED);
  assert.equal(prs[2].days, 0);
  assert.equal(prs[3].owner, null, 'a bot that only carries translations stays out');
  assert.equal(prs[4], undefined, 'so does a dependency bot');
  assert.ok(prs[5].byAgent && prs[5].owner !== AGENT_OWNED, 'credited to whoever merged it');
  assert.equal(counts.builders, 1);
  assert.deepEqual([...new Set(contrib.map((c) => c[0]))], ['1']);
});
test('bots that only move versions are left out, whatever a company calls them', () => {
  const bot = (login) => ({ login, bot: true });
  for (const [a, head] of [[bot('renovate'), ''], [bot('acme-renovate'), ''], [bot('acme-tools'), 'renovate/node-24.x'], [{ login: 'dependabot[bot]' }, '']]) assert.ok(isUpdater(a, head), a.login);
  for (const [a, head] of [[bot('devin-ai-integration'), 'devin/1'], [{ login: 'pat' }, 'renovate/kitchen'], [bot('acme-factory'), 'fix/1']]) assert.ok(!isUpdater(a, head), a.login);
  const pr = (login, title, files) => ({ author: bot(login), title, files: files.map((f) => [f, 1, 1]) }), pins = Array.from({ length: 6 }, (_, i) => pr('acme-ci-bot', `Update acme-${i} pin`, ['uv.lock']));
  const builds = Array.from({ length: 6 }, (_, i) => pr('acme-builder', `Add screen ${i}`, [`src/screen${i}.tsx`]));
  assert.deepEqual(routineBots([...pins, ...builds]), ['acme-ci-bot']);
  assert.deepEqual(routineBots(pins, new Set(['acme-ci-bot'])), [], 'one the person names as an agent stays in');
});
test('release notes and docs pages are words, not a build', () => {
  for (const f of ['docs/v3/release-notes/a.mdx', 'CHANGELOG.md', 'docs/images/a.png']) assert.ok(isDocs(f), f);
  for (const f of ['src/docs.ts', 'app/document/page.tsx']) assert.ok(!isDocs(f), f);
});

test('what the person names as an agent takes no builder time, even under someone\'s name', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agents-')), sam = { login: 'sam', bot: false };
  const pr = (number, head) => ({ repo: 'acme/app', number, title: `Add thing ${number}`, body: '', author: sam, mergedBy: sam, mergedAt: '2026-12-10T12:00:00Z', head, base: 'main', merge: `m${number}`, mergeParents: 1, landed: [], commitCount: 1, issues: [], labels: [], milestone: '', files: [['src/a.js', 10, 1]],
    commits: [[`c${number}`, `Add thing ${number}`, [['sam', 'Sam', 'sam@example.com', '2026-12-10T10:00:00+01:00']]]] });
  writeFileSync(join(dir, 'config.json'), JSON.stringify({ repos: ['acme/app'], days: 90, lookback: 28, start: '2026-09-29', end: '2026-12-27', from: '2026-09-01' }));
  writeFileSync(join(dir, 'prs.jsonl'), [pr(1, 'sam/search'), pr(2, 'nightly/tidy')].map((p) => JSON.stringify(p)).join('\n'));
  const read = (...more) => { execFileSync('node', ['scripts/prepare.mjs', '--run', dir, ...more]); return JSON.parse(readFileSync(join(dir, 'prepared.json'), 'utf8')); };
  assert.equal(read().counts.byAgent, 0, 'nothing on GitHub gives it away');
  const { prs, counts } = read('--agents', 'nightly/');
  assert.deepEqual([counts.byAgent, counts.counted, prs[2].byAgent, prs[2].days, prs[1].byAgent], [1, 2, true, 0, false]);
});
test('every team is counted by the same rule: no share by agents changes how', () => {
  for (const f of ['lib', 'numbers', 'stages', 'page']) assert.doesNotMatch(readFileSync(`scripts/${f}.mjs`, 'utf8'), /agentView|agents\??\.view/);
  assert.doesNotMatch(readFileSync('templates/report.html', 'utf8'), /D\.view/);
});
