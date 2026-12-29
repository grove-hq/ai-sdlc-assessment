#!/usr/bin/env node
// For every pull request: how many lines it changed, added and removed or rewrote, how many of those removed had been
// merged in the 21 days before, and which pull requests had written them. Needs a clone of each repository; finds one
// or makes one. Safe to stop and start again.
//   node scripts/rework.mjs --run DIR [--clone PATH]
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { cloneOf, git } from './clone.mjs';
import { baseOf, carriers, fetchWindow } from './fixes.mjs';
import { RECENT_DAYS, REWORK_COUNTS, addDays, args, isGenerated, need, pool, readJson, runDir, writeJson } from './lib.mjs';

const o = args();
const dir = runDir(o);
const P = readJson(need(join(dir, 'prepared.json'), 'Run prepare.mjs first.'));
const cfg = P.config;
const outPath = join(dir, 'rework.json');
// A file from a kit that looked back a different number of days, or kept fewer counts, is started again.
const kept = existsSync(outPath) ? readJson(outPath) : null;
const out = kept?.days === RECENT_DAYS && kept.v === REWORK_COUNTS ? kept : { done: false, days: RECENT_DAYS, v: REWORK_COUNTS, prs: {} };
const save = (done, why) => writeJson(outPath, { ...out, done, unavailable: why || undefined });

const { mergedAtOf, carriedBy } = carriers(P.prs);

async function check(d, p) {
  const merged = Date.parse(p.mergedAt) / 1000;
  const base = await baseOf(d, p);
  const diff = await git(d, ['-c', 'core.quotePath=false', 'diff', '-U0', '--no-color', '-M', '--diff-filter=AMDR', base, p.merge]);
  if (diff.code !== 0) return null;
  // A file that was moved or renamed is followed to its new name, so only the lines changed on the way count and not the whole file.
  // Each file's hunks: where the removed lines began in the old file, how many were removed, and how many were added in their place.
  const files = new Map();
  let head = false; // between a file's "diff --git" line and its first hunk, where its two names are
  let was = null; // its path before the change, or null when it is new
  let file = null;
  for (const l of diff.out.split('\n')) {
    if (l.startsWith('diff --git ')) { head = true; was = null; file = null; continue; }
    if (head && l.startsWith('--- ')) { was = l.startsWith('--- a/') ? l.slice(6) : null; continue; }
    if (head && l.startsWith('+++ ')) { file = l.startsWith('+++ b/') ? l.slice(6) : was; continue; }
    const m = l.startsWith('@@') && l.match(/^@@ -(\d+)(?:,(\d+))? \+\d+(?:,(\d+))? /);
    if (!m) continue;
    head = false;
    if (!file) continue;
    (files.get(file) ?? files.set(file, { was, hunks: [] }).get(file)).hunks.push([+m[1], m[2] === undefined ? 1 : +m[2], m[3] === undefined ? 1 : +m[3]]);
  }
  let removed = 0;
  let recent = 0;
  // Changed lines: a line rewritten counts once, not as one removed and one added, so each hunk counts the larger of the two.
  let changed = 0;
  // Lines added, which says whether the pull request mostly built or mostly took out. And whose recent lines went: the pull requests that wrote them.
  let added = 0;
  const from = new Map();
  let blamed = 0, read = 0;
  const since = addDays(p.merged, -(RECENT_DAYS + 32));
  for (const [name, f] of files) {
    if (isGenerated(name, f.hunks.reduce((n, h) => n + h[2], 0), f.hunks.reduce((n, h) => n + h[1], 0))) continue;
    const hunks = f.hunks.slice(0, 200);
    const ranges = f.was ? hunks.filter((h) => h[1] > 0) : [];
    if (ranges.length) {
      // A file past the limit, or one blame cannot read, is left out of both counts.
      if (++blamed > 150) continue;
      const b = await git(d, ['blame', '--line-porcelain', `--since=${since}`, ...ranges.flatMap(([s, n]) => ['-L', `${s},+${n}`]), base, '--', f.was]);
      if (b.code !== 0) continue;
      read++;
      let sha = null;
      let when = 0;
      for (const l of b.out.split('\n')) {
        if (/^[0-9a-f]{40} \d+ \d+/.test(l)) sha = l.slice(0, 40);
        else if (l.startsWith('committer-time ')) when = +l.slice(15);
        else if (l[0] === '\t') {
          removed++;
          const landed = mergedAtOf.get(sha) ?? when;
          if (landed < merged && merged - landed <= RECENT_DAYS * 86400) {
            recent++;
            const by = carriedBy.get(sha);
            if (by && by !== p.key) from.set(by, (from.get(by) || 0) + 1);
          }
        }
      }
    }
    changed += hunks.reduce((n, h) => n + Math.max(h[1], h[2]), 0);
    added += hunks.reduce((n, h) => n + h[2], 0);
  }
  if (blamed && !read) return null; // none of it could be read, which is not the same as nothing replaced
  // The three pull requests most of its recent lines came from, for the report's list of what replaced what.
  return [removed, recent, changed, added, [...from].sort((a, b) => b[1] - a[1]).slice(0, 3)];
}

const began = Date.now();
const todo = Object.values(P.prs).filter((p) => p.period >= 0 && p.owner && !p.rollup && p.merge && !out.prs[p.key]);
const byRepo = new Map();
for (const p of todo) (byRepo.get(p.repo) ?? byRepo.set(p.repo, []).get(p.repo)).push(p);
let failed = 0;
for (const [ri, list] of byRepo) {
  const repo = cfg.repos[ri];
  const d = await cloneOf(repo, dir, o.clone);
  if (!d) { save(true, `no clone of ${repo} could be found or made`); console.log(`OK: no clone of ${repo} could be found or made, so the report will not separate fixes to recent work from other fixes.`); process.exit(0); }
  if ((await git(d, ['cat-file', '-e', `${list.at(-1).merge}^{commit}`])).code !== 0) await git(d, ['fetch', '--quiet', '--no-tags', 'origin'], { timeout: 600000 });
  const fetched = await fetchWindow(d, P.prs, cfg.from);
  if (fetched) console.log(`Fetched ${fetched} file versions for ${repo} in ${Math.round((Date.now() - began) / 1000)}s.`);
  let n = 0;
  await pool(list, 6, async (p) => {
    const r = await check(d, p);
    if (r) out.prs[p.key] = r; else failed++;
    if (++n % 100 === 0) { save(false); console.log(`${n} of ${list.length} in ${repo}`); }
  });
}
save(true);
const all = Object.values(out.prs);
const lines = all.reduce((n, r) => n + r[2], 0);
console.log(`OK: line check done for ${all.length} pull requests in ${Math.round((Date.now() - began) / 1000)}s${failed ? `; ${failed} could not be read and are treated as not checked` : ''}. ${all.filter(([rm, rc]) => rm >= 3 && rc * 2 >= rm).length} removed mostly lines merged in the ${RECENT_DAYS} days before. Of ${lines.toLocaleString('en-US')} changed lines, ${lines ? Math.round((100 * all.reduce((n, r) => n + r[1], 0)) / lines) : 0}% rewrote or removed one of those.`);
