#!/usr/bin/env node
// Finds the team's earlier report before this one writes over it, and keeps what the two are compared by in previous/.
//   node scripts/previous.mjs --run DIR [--from FOLDER_OR_REPORT.html] [--none]
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { args, fail, nice, readJson, runDir, writeJson } from './lib.mjs';
import { SIZE_V, linesOf, sizeOf } from './size.mjs';
import { isJudged } from './stages.mjs';

const o = args(), dir = runDir(o), prev = join(dir, 'previous'), KEEP = ['areas.json', 'ideal.json', 'strategy.md', 'numbers.json', 'story.json', 'report.html', 'size.json', 'config.json', 'prepared.json', 'prs.jsonl'];
const has = (d, f) => existsSync(join(d, f)), json = (d, f) => (has(d, f) ? readJson(join(d, f)) : null);
const saysFirst = (s) => `${nice(s.from)} to ${nice(s.to)} ${s.to.slice(0, 4)}`;
const done = (s, how) => { console.log(`OK: an earlier report was found. Pull requests are counted at the size they had in the first one, ${saysFirst(s)}: ${Math.round(s.all[0] / s.all[1])} changed lines on average.${how ? ` ${how}` : ''}`); process.exit(0); };
/** The data inside a saved report page. */
const pageOf = (f) => { const h = readFileSync(f, 'utf8'), a = h.indexOf('/*DATA*/'), b = h.lastIndexOf('/*END*/'); try { return JSON.parse(h.slice(a + 8, b).trim().replace(/^const DATA=/, '').replace(/;$/, '')); } catch { return null; } };

if (o.none === true) { console.log('OK: this is the first report. Its pull request sizes are what later ones are held to.'); process.exit(0); }
// The usual places: the folder the founder named, this run's own folder, and the ones this tool has used, beside it.
const beside = dirname(resolve(dir)), named = typeof o.from === 'string' ? o.from : null;
if (named && !existsSync(named)) fail(`there is nothing at ${named}. Ask the founder for the folder or the saved report page again, or pass --none if there isn't one.`);
const file = named && statSync(named).isFile() ? named : null, folder = named && !file ? [named, join(named, 'ai-sdlc-assessment'), join(named, 'software-factory-audit')] : [];
const isRun = (d) => has(d, 'numbers.json') || has(d, 'report.html');
const set = has(prev, 'numbers.json') || has(prev, 'report.html') || has(prev, 'size.json');
const found = file ? null : (named ? folder : [dir, ...['ai-sdlc-assessment', 'software-factory-audit'].map((n) => join(beside, n)).filter((d) => resolve(d) !== resolve(dir))]).find(isRun);
if (named && !file && !found) fail(`${named} holds no numbers.json or report.html, so it isn't a report's folder. Ask the founder again, or pass --none if there isn't one.`);

// Once this run has begun, its own folder holds the new report's files. What was set aside before that is kept.
const begun = found === dir && set && (() => { const a = json(prev, 'numbers.json')?.meta, b = json(dir, 'numbers.json')?.meta, c = json(dir, 'config.json'); return a && ((b && a.start === b.start && a.end === b.end) || (c && c.start !== b?.start)); })();
if (file) { mkdirSync(prev, { recursive: true }); for (const f of KEEP) rmSync(join(prev, f), { force: true }); copyFileSync(file, join(prev, 'report.html')); }
else if (found && !begun) {
  mkdirSync(prev, { recursive: true });
  for (const f of KEEP) { rmSync(join(prev, f), { force: true }); if (has(found, f)) copyFileSync(join(found, f), join(prev, f)); }
} else if (!set) {
  console.log(`ASK: no earlier report in ${dir} or beside it. Ask the founder once, with your first message: "Have you run this assessment before? If so, where is that folder or report?" Then run this again with --from and the path, or with --none when they say no or don't know. Go on with step 2 while you wait.`);
  process.exit(0);
}

// The first report's own size, which every report since has carried forward.
const kept = json(prev, 'size.json');
if (kept?.v === SIZE_V) done(kept);
const page = has(prev, 'report.html') ? pageOf(join(prev, 'report.html')) : null;
if (page?.size?.v === SIZE_V) { writeJson(join(prev, 'size.json'), page.size); done(page.size); }
// A report from before sizes were kept: from what it saved, as long as that is still the same download.
const N = json(prev, 'numbers.json'), P = json(prev, 'prepared.json'), M = N?.meta;
if (P && has(prev, 'prs.jsonl') && (!M || (M.start === P.config.start && M.end === P.config.end))) {
  const raw = new Map(readFileSync(join(prev, 'prs.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => { const p = JSON.parse(l); return [`${p.repo}#${p.number}`, p]; }));
  const cfg = P.config, sorted = new Map((N?.rows || []).map((r) => [r[0], r]));
  const rows = Object.values(P.prs).filter((p) => (N ? sorted.has(p.key) : p.period != null && p.period >= 0 && !p.rollup && p.owner)).map((p) => ({ key: p.key, merged: p.merged, mine: p.mine, raw: raw.get(`${cfg.repos[p.repo]}#${p.number}`), kind: sorted.get(p.key)?.[4], col: sorted.get(p.key)?.[3] })).filter((r) => r.raw);
  // An older kit stopped at the first 100 files of each. Guessing the rest here and reading them all in the new report would compare two different counts, so that report is downloaded again.
  const partly = rows.some(({ raw: r }) => r.files.length === 100 && !r.cut && r.files.reduce((s, f) => s + f[1] + f[2], 0) < r.additions + r.deletions);
  if (rows.length && !partly) {
    const s = sizeOf({ rows, lines: linesOf(rows, cfg.start), judged: rows.filter((r) => isJudged(r, r.raw, cfg.end)), bets: N?.bets || [], cfg });
    writeJson(join(prev, 'size.json'), s); done(s, N ? 'That report didn\u2019t keep the size, so it was worked out from the pull requests it saved.' : 'That report didn\u2019t keep the size, so it was worked out from GitHub for the same dates.');
  }
}
// A saved page on its own gives the dates in words, and the repositories without their owner.
const last = String(page?.dates || '').match(/(\d{1,2}) (\w{3})\w* (\d{4})$/), month = last ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(last[2]) / 3 : -1;
const at = M || (last && month >= 0 && page.repos?.length ? { days: page.days, end: `${last[3]}-${String(month + 1).padStart(2, '0')}-${last[1].padStart(2, '0')}`, repos: page.repos.map((r) => `OWNER/${r[0]}`) } : null);
if (at?.repos && at.end) { console.log(`NEXT: that report didn't keep the size of its pull requests, or the download it came from. Get them from GitHub for the same dates: fetch.mjs --run ${prev} --repos ${at.repos.join(',')} --days ${at.days} --end ${at.end}, then prepare.mjs --run ${prev}, then this again.${M ? '' : ' Put the account each repository belongs to in place of OWNER.'} Leave the output of both out of what you tell the founder. If GitHub refuses, go on: this report then starts the count, and tell the founder so in one line when you hand it over.`); process.exit(0); }
console.log(`OK: an earlier report was found${file ? ` in ${basename(file)}` : ''}, but it doesn't say how big its pull requests were or give the dates to look them up by. This report starts the count. Tell the founder so in one line when you hand it over.`);
