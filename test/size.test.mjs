import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { counted, FILE_LINES, linesOf, sameRepos, sizeOf, unitOf } from '../scripts/size.mjs';
import { onlySmaller, outTo } from '../scripts/stages.mjs';
import { valueOf } from '../scripts/value.mjs';

const START = '2026-01-01', cfg = { start: START, end: '2026-03-31', repos: ['a/b'] };
const pr = (n, files, over = {}) => ({ key: String(n), merged: '2026-01-10', kind: 'new', col: 'ONE', ...over, raw: { repo: 'a/b', files, additions: files.reduce((s, f) => s + f[1], 0), deletions: files.reduce((s, f) => s + f[2], 0) } });
const team = Array.from({ length: 40 }, (_, i) => pr(i, [[`src/f${i}.ts`, 120, 20], [`src/g${i % 7}.ts`, 60, 0]], { merged: `2026-0${1 + (i % 3)}-1${i % 9}`, col: i % 2 ? 'ONE' : 'TWO' }));
const split = (l, n) => l.flatMap((p) => Array.from({ length: n }, (_, j) => ({ ...pr(`${p.key}-${j}`, p.raw.files.map(([f, a, r]) => [f, a / n, r / n])), merged: p.merged, kind: p.kind, col: p.col })));
const bets = [{ id: 'ONE', name: 'One' }, { id: 'TWO', name: 'Two' }], first = sizeOf({ rows: team, lines: linesOf(team, START), judged: team, bets, cfg });
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 0.01 * b + 0.01, `${why}: ${a} and ${b}`);

test('a first report counts what merged', () => near(counted(team, linesOf(team, START), unitOf(first, 'all')), team.length, 'same report'));

test('splitting the same work never raises any count', () => {
  for (const n of [2, 5, 20]) { const more = split(team, n), lines = linesOf(more, START);
    near(counted(more, lines, unitOf(first, 'all')), team.length, `all in ${n}`);
    near(counted(more, lines, unitOf(first, 'test')), team.length, `judged in ${n}`);
    for (const b of bets) near(counted(more.filter((r) => r.col === b.id), lines, unitOf(first, 'new', b)), 20, `${b.id} in ${n}`); }
});

test('splitting a huge file or a generated one gets no further than leaving it whole', () => {
  const big = [pr(1, [['src/huge.ts', 4000, 0], ['pnpm-lock.yaml', 9000, 0], ['data/list.json', 6000, 0]])], of = (l) => [...linesOf(l, START).values()].reduce((s, x) => s + x, 0);
  assert.equal(of(big), FILE_LINES);
  near(of(split(big, 10)), FILE_LINES, 'in ten');
});

test('more work at the same size counts in full, and bigger pull requests are never counted up', () => {
  const twice = [...team, ...team.map((p) => ({ ...p, key: `x${p.key}`, raw: { ...p.raw, files: p.raw.files.map(([f, a, r]) => [`new/${f}`, a, r]) } }))];
  near(counted(twice, linesOf(twice, START), unitOf(first, 'all')), 80, 'twice the work');
  const fewer = team.slice(0, 20).map((p, i) => ({ ...p, raw: { ...p.raw, files: [...p.raw.files, ...team[i + 20].raw.files] } }));
  assert.equal(counted(fewer, linesOf(fewer, START), unitOf(first, 'all')), 20);
});

test('files past the first hundred are taken to be like the ones that were read', () => {
  const p = pr(1, Array.from({ length: 100 }, (_, i) => [`src/${i}.ts`, 10, 0])); p.raw.additions = 3000;
  assert.equal(Math.round(linesOf([p], START).get('1')), 3000);
});

test('a bet the first report did not have goes by its new work, and a renamed one is not taken for the old', () => {
  const all = first.new[0] / first.new[1];
  assert.equal(unitOf(first, 'new', { id: 'THREE', name: 'Three' }), all);
  assert.equal(unitOf(first, 'new', { id: 'ONE', name: 'Something else' }), all);
  assert.ok(sameRepos(['A/b', 'c/d'], ['c/d', 'a/B']) && !sameRepos(['a/b'], ['a/b', 'c/d']));
});

test('Output improves only when the code does too, and smaller pull requests alone never make it slip', () => {
  const p = (l) => l.map(([real, code]) => ({ real, code }));
  assert.equal(outTo(p([[10, 1000], [15, 1000], [20, 1000]]), [10, 10, 10]), null);
  assert.equal(outTo(p([[10, 1000], [15, 1500], [20, 2000]]), [10, 15, 20]), 'up');
  assert.equal(outTo(p([[20, 2000], [20, 1500], [20, 1000]]), [20, 15, 10]), null);
  assert.equal(outTo(p([[20, 2000], [15, 1500], [10, 1000]]), [20, 15, 10]), 'down');
  assert.ok(onlySmaller(p([[10, 1000], [15, 1000], [20, 1000]])) && !onlySmaller(p([[10, 1000], [15, 1500], [20, 2000]])));
});

test('the headline says when it counts at the first report\'s size', () => {
  const rules = JSON.parse(readFileSync(new URL('../benchmarks.json', import.meta.url), 'utf8')).value, base = { bets: [{ share: 30, want: 35, fresh: 80 }], merged: 300, weeks: 90 / 7, fresh: 46, freshGoal: 60, back: 12, judged: 200, rate: 9.3, shown: true, start: 'plan', rules };
  const plain = valueOf(base), sized = valueOf({ ...base, sized: true });
  assert.equal(plain.now, sized.now); assert.equal(plain.to, sized.to); assert.ok(!('sized' in plain));
  assert.match(sized.say.join(' '), /^.*At your first report’s size, you merge/);
});

const run = (dir, ...a) => execFileSync('node', [new URL('../scripts/previous.mjs', import.meta.url).pathname, '--run', dir, ...a], { encoding: 'utf8' });
const place = () => { const at = mkdtempSync(join(tmpdir(), 'size-')), dir = join(at, 'ai-sdlc-assessment'); mkdirSync(dir); return [at, dir]; };
const put = (d, f, x) => { mkdirSync(d, { recursive: true }); writeFileSync(join(d, f), typeof x === 'string' ? x : JSON.stringify(x)); };
const meta = { start: START, end: cfg.end, days: 90, repos: cfg.repos };

test('with no earlier report it asks one question, and a no lets the run go on', () => {
  const [, dir] = place(), said = run(dir);
  assert.match(said, /^ASK: .*Have you run this assessment before\? If so, where is that folder or report\?/);
  assert.match(run(dir, '--none'), /^OK/);
});

test('the first report\'s size is carried on, and never replaced by the one before', () => {
  const [, dir] = place(); put(dir, 'numbers.json', { meta: { ...meta, start: '2026-04-01', end: '2026-06-29' } }); put(dir, 'size.json', first);
  assert.match(run(dir), /^OK/);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'previous', 'size.json'), 'utf8')), first);
  put(dir, 'config.json', { ...meta, start: '2026-07-01' }); put(dir, 'size.json', { ...first, from: '2026-07-01' });
  run(dir);
  assert.equal(JSON.parse(readFileSync(join(dir, 'previous', 'size.json'), 'utf8')).from, START, 'running it again part of the way through keeps what was set aside');
});

test('an older report gives its size from what it saved, from its page, or from GitHub', () => {
  const [at, dir] = place(), old = join(at, 'software-factory-audit'), prs = Object.fromEntries(team.map((p) => [p.key, { key: p.key, repo: 0, number: +p.key, merged: p.merged }]));
  put(old, 'numbers.json', { meta, bets, rows: team.map((p) => [p.key, 'A', null, p.col, 'new', 1]) }); put(old, 'prepared.json', { config: { ...cfg, days: 90 }, prs }); put(old, 'prs.jsonl', team.map((p) => JSON.stringify({ ...p.raw, number: +p.key })).join('\n'));
  assert.match(run(dir), /worked out from the pull requests it saved/);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'previous', 'size.json'), 'utf8')).all, first.all);
  const [at2, dir2] = place(); put(at2, 'saved.html', `<script>/*DATA*/const DATA=${JSON.stringify({ size: first })};/*END*/</script>`);
  assert.match(run(dir2, '--from', join(at2, 'saved.html')), /^OK/);
  assert.ok(existsSync(join(dir2, 'previous', 'size.json')));
  const [at4, dir4] = place(); put(at4, 'old.html', `<script>/*DATA*/const DATA=${JSON.stringify({ repos: [['b', 40]], dates: '1 Jan \u2013 31 Mar 2026', days: 90 })};/*END*/</script>`);
  assert.match(run(dir4, '--from', join(at4, 'old.html')), /^NEXT: .*--repos OWNER\/b --days 90 --end 2026-03-31/);
  const [, dir3] = place(); put(dir3, 'numbers.json', { meta });
  assert.match(run(dir3), /^NEXT: .*--repos a\/b --days 90 --end 2026-03-31/);
});
