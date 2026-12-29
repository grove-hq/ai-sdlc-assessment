import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { AGENT_OWNED, agentView, isDocs, isUpdater, judged, routineBots } from '../scripts/lib.mjs';

test('each bet is judged on both shares from a quarter by agents alone, and leads with what merged from a half', () => {
  assert.equal(agentView(5, 6, 400), null);
  assert.equal(agentView(25, 10, 400), 'both');
  assert.equal(agentView(23, 37, 400), 'both');
  assert.equal(agentView(50, 10, 400), 'lead');
  assert.equal(agentView(10, 90, 6), null, 'a handful of pull requests in the last period decides nothing');
});

test('a bet gets no verdict when time and what merged disagree', () => {
  assert.equal(judged(5, 20, 20, null), 'low', 'time alone decides when agents do little by themselves');
  assert.equal(judged(5, 20, 20, 'both'), 'split');
  assert.equal(judged(5, 6, 20, 'both'), 'low');
  assert.equal(judged(5, 40, 20, 'both'), 'split', 'too low by one and too high by the other');
  assert.equal(judged(20, 25, 20, 'both'), 'good');
  assert.equal(judged(20, 25, 20, 'lead'), 'near');
});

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
test('a bet that is over on both counts is over, not Mixed', () => {
  assert.equal(judged(15, 10, 5, 'both'), 'high');
  assert.equal(judged(15, 10, 5, 'lead'), 'high');
  assert.equal(judged(10, 15, 5, 'both'), 'high');
  assert.equal(judged(15, 5, 5, 'both'), 'split', 'on target by one count is a real disagreement');
  assert.equal(judged(15, 1, 5, 'both'), 'split', 'over by one and just under by the other');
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
