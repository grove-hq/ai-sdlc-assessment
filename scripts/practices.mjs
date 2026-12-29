#!/usr/bin/env node
// Looks for the practices a fast team has around its coding agents: the checks that run on every pull request, who has to
// agree before one of those checks changes, code that switches a check off, and a running copy of each change to test in.
// The report turns what is missing into actions. Without this file it leaves out the ones that need it.
//   node scripts/practices.mjs --run DIR [--clone PATH]
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { cloneOf, fetchAll, git, isPartial } from './clone.mjs';
import { KINDS, OFF, PRACTICES, isGuard, owns, readChecks } from './habits.mjs';
import { args, need, readJson, runDir, sh, writeJson } from './lib.mjs';

const o = args(), dir = runDir(o);
const P = readJson(need(join(dir, 'prepared.json'), 'Run prepare.mjs first.')), cfg = P.config;
const mine = Object.values(P.prs).filter((p) => p.period >= 0 && p.owner && !p.rollup);
/** The latest pull requests of each repository whose checks and running copies are read. */
const SAMPLE = 60;
/** Files that hold no code to check, so a switch named in one switches nothing off. */
const SKIP = ['md', 'mdx', 'json', 'lock', 'snap'];
const PREVIEW = /deploy.?preview|review.?app\b|cloudflare pages|preview.?(deploy|env|site|url)/i, HOSTED = /https?:\/\/[^\s)"'<>\/]*(\.(vercel|netlify|fly|railway)\.(app|dev)|\.pages\.dev|\.workers\.dev|\.onrender\.com|\.herokuapp\.com|\bpreview\b)/i;
// What GitHub gave an earlier run is kept, so one it refuses never loses what was already read.
const at0 = join(dir, 'practices.json'), kept = existsSync(at0) ? readJson(at0) : null, old = kept?.v === PRACTICES ? kept : null;
const out = { v: PRACTICES, repos: [], off: {}, sample: { ...old?.sample } };

for (const [i, repo] of cfg.repos.entries()) {
  const list = mine.filter((p) => p.repo === i).sort((a, b) => b.mergedAt.localeCompare(a.mergedAt)), at = { repo, read: false };
  out.repos.push(at);
  if (!list.length) continue;

  // ---- What ran on the latest pull requests. Only the names of the checks are kept.
  const before = old?.repos.find((x) => x.repo === repo), names = new Set(before?.names), [owner, name] = repo.split('/');
  for (let n = 0; n < Math.min(SAMPLE, list.length); n += 10) {
    const some = list.slice(n, Math.min(n + 10, SAMPLE));
    const q = `query($o:String!,$n:String!){repository(owner:$o,name:$n){${some.map((p) => `p${p.number}:pullRequest(number:${p.number}){commits(last:1){nodes{commit{deployments(first:10){nodes{environment}}statusCheckRollup{contexts(first:60){nodes{__typename ...on CheckRun{name} ...on StatusContext{context}}}}}}} comments(first:15){nodes{author{__typename} body}}}`).join(' ')}}}`;
    let d;
    for (let go = 0; go < 3 && !d; go++) {
      if (go) await new Promise((z) => setTimeout(z, 3000 * go));
      const r = await sh('gh', ['api', 'graphql', '-f', `query=${q}`, '-f', `o=${owner}`, '-f', `n=${name}`], { timeout: 90000 });
      try { d = JSON.parse(r.out).data?.repository; } catch { /* asked again, then given up on below */ }
    }
    if (!d) { if (!before || before.unread) at.unread = 1; break; }
    for (const p of some) { const pr = d[`p${p.number}`], c = pr?.commits.nodes[0]?.commit; if (!c) continue;
      const ran = (c.statusCheckRollup?.contexts.nodes || []).map((x) => x.name || x.context).filter(Boolean); ran.forEach((x) => names.add(x));
      // A copy leaves a deployment, a check named after it, or a link a bot posts. A deployment to production is not a copy to test in.
      const linked = pr.comments.nodes.some((x) => x.author?.__typename === 'Bot' && HOSTED.test(x.body));
      out.sample[p.key] = { ran: ran.length, copy: linked || ran.some((x) => PREVIEW.test(x)) || c.deployments.nodes.some((x) => !/^prod(uction)?\b/i.test(x.environment)) ? 1 : 0 }; }
  }

  at.names = [...names];

  // ---- What the repository holds today: its checks, and the file that says who has to agree to a change.
  const d = await cloneOf(repo, dir, o.clone);
  if (!d) continue;
  const tip = list[0].merge;
  if ((await git(d, ['cat-file', '-e', `${tip}^{commit}`])).code !== 0) await git(d, ['fetch', '--quiet', '--no-tags', 'origin'], { timeout: 600000 });
  const tree = await git(d, ['-c', 'core.quotePath=false', 'ls-tree', '-r', tip]);
  if (tree.code !== 0) continue;
  const idOf = new Map(tree.out.split('\n').filter(Boolean).map((l) => [l.slice(l.indexOf('\t') + 1), l.split(/\s/)[2]])), files = [...idOf.keys()], guards = files.filter(isGuard);
  const own = ['.github/CODEOWNERS', 'CODEOWNERS', 'docs/CODEOWNERS'].find((f) => files.includes(f)), toShow = [...guards, ...files.filter((f) => /(^|\/)package\.json$/.test(f))].slice(0, 80);

  // Pull requests that added a line that switches a check off. The checks' own files and their tests name those switches, so they are left out below.
  const by = new Map(list.filter((p) => p.merge).map((p) => [p.merge, p.key]));
  const log = (how) => git(d, ['-c', 'core.quotePath=false', 'log', '--no-walk=unsorted', '--stdin', '--first-parent', '-m', ...how, '--', '.', ...SKIP.map((x) => `:(exclude)*.${x}`)], { input: `${[...by.keys()].join('\n')}\n`, timeout: 300000 });
  if (await isPartial(d)) {
    // Which contents each change touched can be told without downloading any. A submodule (mode 160000) is a commit somewhere else, and all zeros is a file that wasn't there.
    const raw = await log(['--raw', '--no-abbrev', '--no-renames', '--format=']), ids = new Set([...toShow, own].filter(Boolean).map((f) => idOf.get(f)));
    for (const l of raw.out.split('\n')) { const m = l.match(/^:(\d+) (\d+) (\w+) (\w+) /); if (m) for (const [mode, id] of [[m[1], m[3]], [m[2], m[4]]]) if (mode !== '160000' && !/^0+$/.test(id)) ids.add(id); }
    await fetchAll(d, [...ids]);
  }

  const show = async (f) => (await git(d, ['show', `${tip}:${f}`])).out;
  const texts = await Promise.all(toShow.map(show)), rules = own ? await show(own) : '';
  Object.assign(at, { read: true, checks: readChecks([...names], guards, texts), owned: guards.map((f) => [f, owns(rules, f) ? 1 : 0]),
    // Ruby or PHP, say, has nothing to check unless a team adds types of its own, so type checks are looked for only where they are usual.
    typed: files.filter((f) => /\.(tsx?|py)$/.test(f)).length >= 10 ? 1 : 0, ui: files.some((f) => /\.(tsx|jsx|vue|svelte)$/.test(f)) ? 1 : 0 });

  const added = await log(['-p', '-U0', '--no-color', '--format=%x01%H', '-E', `-G${OFF.source}`]);
  if (added.code !== 0) { at.offUnread = 1; continue; }
  // A line that only moved, or a switch swapped for another, leaves as many as before, so what counts is how many more there are.
  let key = null, file = '', marks = {}, gone = {};
  for (const l of added.out.split('\n')) {
    if (l[0] === '\x01') { key = by.get(l.slice(1).trim()); file = ''; }
    else if (l.startsWith('+++ ')) { if (l !== '+++ /dev/null') file = l.slice(6).trim(); }
    else if (l.startsWith('--- ')) file = l.slice(6).trim();
    else if (key && (l[0] === '+' || (l[0] === '-' && !l.startsWith('--- '))) && file && !isGuard(file) && !/(^|\/)(trellis|eslint-config|lint-rules)\//.test(file)) { const m = l.match(OFF); if (m && l[0] === '-') gone[key] = (gone[key] || 0) + 1; else if (m) (marks[key] ??= []).push(m[0].trim()); }
  }
  for (const [k, l] of Object.entries(marks)) if (l.length > (gone[k] || 0)) out.off[k] = l.slice(gone[k] || 0);
}
writeJson(at0, out);
const read = out.repos.filter((x) => x.read).length;
console.log(`OK: read the checks of ${read} of ${cfg.repos.length} repositories (${KINDS.map(([id]) => `${id} ${out.repos.filter((x) => x.checks?.includes(id)).length}`).join(', ')}) and what ran on ${Object.keys(out.sample).length} pull requests.${out.repos.some((x) => x.unread) ? ' GitHub refused some of them. Run this again later, or go on: the report leaves out what it could not read.' : ''}`);
const missed = out.repos.filter((x) => x.offUnread || (!x.read && mine.some((p) => cfg.repos[p.repo] === x.repo))).map((x) => `${x.repo} (${x.read ? 'which changes switched a check off' : 'its checks, and which changes switched one off'})`);
if (missed.length) console.log(`SKIPPED: could not read ${missed.join(', ')}. Run this once more. If it still says so, go on: the report leaves that out, so tell the founder it wasn't checked.`);
