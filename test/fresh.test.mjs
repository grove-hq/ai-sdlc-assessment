import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import * as links from '../scripts/links.mjs';
import * as size from '../scripts/size.mjs';
import { benchmarks, copiesIn, mainPage } from '../scripts/lib.mjs';
import { lineFor } from '../scripts/stages.mjs';

const START = '2026-01-01', pr = (n, files, merged = '2026-01-10') => ({ key: String(n), merged, raw: { repo: 'a/b', files, additions: files.reduce((s, f) => s + f[1], 0), deletions: files.reduce((s, f) => s + f[2], 0) } });
const page = readFileSync(new URL('../templates/report.html', import.meta.url), 'utf8');

test('a pull request that only takes files out, or only brings in translations, doesn’t set the size of the rest', () => {
  const work = Array.from({ length: 20 }, (_, i) => pr(i, [[`src/a${i}.ts`, 80, 20]]));
  const gone = pr('gone', Array.from({ length: 400 }, (_, i) => [`old/f${i}.ts`, 0, 200])), words = pr('words', Array.from({ length: 300 }, (_, i) => [`app/i18n/locale/${i}/settings.json`, 90, 40]));
  const lines = size.linesOf([...work, gone, words], START);
  assert.equal(lines.get('gone'), 0); assert.equal(lines.get('words'), 0); assert.equal(lines.get('3'), 100);
});

test('a file that lost lines in one pull request and gained them in another still counts both', () => {
  const lines = size.linesOf([pr(1, [['src/a.ts', 0, 60]]), pr(2, [['src/a.ts', 40, 0]])], START);
  assert.equal(lines.get('1'), 60); assert.equal(lines.get('2'), 40);
});

test('work that landed somewhere else isn’t counted again in the pull request that carries it', () => {
  assert.equal(size.linesOf([{ ...pr(1, [['src/a.ts', 100, 0]]), mine: 0.25 }], START).get('1'), 25);
});

test('a size saved under the old count is worked out again, not compared with the new one', () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'fresh-')), 'ai-sdlc-assessment'), cfg = { start: START, end: '2026-03-31', repos: ['a/b'], days: 90 }, prs = Array.from({ length: 12 }, (_, i) => pr(i + 1, [[`src/a${i}.ts`, 80, 20]]));
  mkdirSync(dir);
  const put = (f, x) => writeFileSync(join(dir, f), typeof x === 'string' ? x : JSON.stringify(x));
  put('size.json', { v: 1, from: START, to: cfg.end, repos: cfg.repos, all: [90000, 12], new: [90000, 12], test: [90000, 12], bets: {} });
  put('numbers.json', { meta: cfg, bets: [], rows: prs.map((p) => [p.key, 'A', null, 'new', 'new', 1]) });
  put('prepared.json', { config: cfg, prs: Object.fromEntries(prs.map((p) => [p.key, { key: p.key, repo: 0, number: +p.key, merged: p.merged }])) });
  put('prs.jsonl', prs.map((p) => JSON.stringify({ ...p.raw, number: +p.key })).join('\n'));
  assert.match(execFileSync('node', [new URL('../scripts/previous.mjs', import.meta.url).pathname, '--run', dir], { encoding: 'utf8' }), /100 changed lines on average/);
});

test('a download that stopped at 100 files is asked for again, not guessed at', () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'fresh-')), 'ai-sdlc-assessment'), cfg = { start: START, end: '2026-03-31', repos: ['a/b'], days: 90 }, p = pr(1, Array.from({ length: 100 }, (_, i) => [`src/a${i}.ts`, 8, 2]));
  const run = (raw) => { mkdirSync(dir, { recursive: true }); const put = (f, x) => writeFileSync(join(dir, f), JSON.stringify(x)); put('numbers.json', { meta: cfg, bets: [], rows: [['1', 'A', null, 'new', 'new', 1]] }); put('prepared.json', { config: cfg, prs: { 1: { key: '1', repo: 0, number: 1, merged: p.merged } } }); put('prs.jsonl', { ...raw, number: 1 }); return execFileSync('node', [new URL('../scripts/previous.mjs', import.meta.url).pathname, '--run', dir, '--from', dir], { encoding: 'utf8' }); };
  assert.match(run({ ...p.raw, additions: 5000 }), /^NEXT:/);
});

test('a plan nobody was let into is left out, like one that couldn’t be opened', () => {
  const x = { plan: 'ABC-1', asked: false, late: false, unopened: false, pages: [] };
  assert.equal(links.leftOut(x, false, 200), 'plan', 'named, and never looked up');
  assert.equal(links.leftOut({ ...x, asked: true, unopened: true }, false, 200), 'plan', 'looked up, and shut');
  assert.equal(links.leftOut(x, true, 200), null, 'an issue from before the build can be read');
  assert.equal(links.leftOut({ ...x, plan: null }, false, 200), null, 'no plan was named');
  assert.equal(links.leftOut({ ...x, late: true, asked: true }, false, 200), null, 'a plan written late is no plan');
  assert.equal(links.leftOut({ ...x, asked: true, pages: [{ from: 'plan', missing: true }] }, true, 0), 'page', 'the plan hands over to a page nobody opened');
  assert.equal(links.leftOut({ ...x, asked: true, pages: [{ from: 'above', missing: true }] }, true, 0), null, 'a page above the plan is not the plan');
});

test('an action about a bet opens when no split was named', () => {
  const code = page.slice(page.indexOf('const aboutOf='), page.indexOf('const rowOf='));
  const is = (b) => vm.runInNewContext(`${code};aboutOf(card)`, { W4: { bets: { ONE: b } }, D: { line: { at: [{ stages: [] }] }, rewritten: {} }, homeOf: () => 'bets', E: String, HELD: { low: 'Too low' }, OUTU: '', ratesRework: () => null, card: { named: ['One', 'c.ONE'], bold: '12%', under: 'of builder time on One' } });
  assert.equal(is({ share: [12], is: null }).big, '12%'); assert.equal(is({ share: [12], is: null }).chip, '');
  assert.match(is({ share: [12], is: ['low'] }).chip, /Too low/);
});

test('a month with too few builders gives no figure per builder, even when the whole window does', () => {
  const m = { days: 40, perDay: 2, plans: 0, read: null, stock: null, built: 0, judged: 0, waitingOn: 0, reviewed: 0, waits: null, fresh: 70, out: 4.6, real: 4.6, code: 900, from: { plan: 0, ticket: 0 }, sums: {} }, B = benchmarks('.', []);
  const at = (mergesBy) => lineFor({ all: m, p: [m, m, m] }, { B, stage: 'early', on: { merges: true, review: true, times: true, rework: true, mergesBy }, bets: null, goal: null, names: { areaName: String, kindName: String } }).map((l) => l.stages.find((s) => s.id === 'out').k !== 'none');
  assert.deepEqual(at(undefined), [true, true, true, true]); assert.deepEqual(at([true, true, false]), [true, true, true, false]);
});

test('work copied to a release branch stays with the pull request it came from', () => {
  const q = (number, title, mergedAt = '2026-01-01') => ({ number, title, mergedAt }), long = 'fix(results): pass the snapshot to the compact results in public pages, reports and exports', p = q(99, 'Backport 5.2.1', '2026-02-01');
  const from = copiesIn([q(12, 'Fix the date'), q(13, long), q(14, 'Fix the date picker', '2026-03-01'), p]);
  assert.equal(from('Fix the date (#12)', p).number, 12);
  assert.equal(from('Fix the date (#12) (#40)', p).number, 12, 'the copy got a number of its own');
  assert.equal(from(`${long.slice(0, 68)}\u2026`, p).number, 13, 'a long first line comes cut short');
  assert.equal(from('Tidy up after the rename (#12)', p), null, 'it only names that pull request');
  assert.equal(from('Fix the date picker (#14)', p), null, 'that one merged later');
  assert.equal(from('Fix\u2026', p), null); assert.equal(from('Backport 5.2.1 (#99)', p), null);
});

test('a period is held to the same number of builders as the whole window', () => {
  assert.deepEqual(mainPage({ steady: 4, steadyBy: [4, 3, 2] }).mergesBy, [true, true, false]);
  assert.deepEqual(mainPage({ steady: 2, steadyBy: [3, 1, 1] }).mergesBy, [false, false, false]);
  assert.deepEqual(mainPage({ steady: 4 }).mergesBy, [true, true, true], 'a run from before this was kept');
});

test('every script can be read by Node', () => {
  const at = new URL('../scripts/', import.meta.url).pathname;
  for (const f of readdirSync(at)) execFileSync('node', ['--check', join(at, f)], { stdio: 'pipe' });
});
