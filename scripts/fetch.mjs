#!/usr/bin/env node
// Downloads merged pull requests: the window, plus the days before it that the line check looks back over.
//   node scripts/fetch.mjs --run DIR --repos owner/name[,owner/name] [--days 90] [--end YYYY-MM-DD]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RECENT_DAYS, addDays, args, day, diffDays, fail, pool, runDir, sh, writeJson } from './lib.mjs';

// A week more than the line check looks back, so a commit merged just before its window is still known.
const LOOKBACK = RECENT_DAYS + 7;
const o = args({ days: 90 });
if (typeof o.repos !== 'string') fail('pass --repos owner/name[,owner/name]');
const dir = runDir(o);
const repos = o.repos.split(',').map((s) => s.trim()).filter(Boolean);
// Days are UTC throughout. Today is unfinished, and west of UTC it may not have begun, so the window ends yesterday.
const end = typeof o.end === 'string' ? o.end : addDays(day(new Date()), -1);
const start = addDays(end, -(+o.days - 1));
const from = addDays(start, -LOOKBACK);

const COMMIT = 'oid messageHeadline authors(first:4){nodes{name email date user{login}}}';
const QUERY = `query($q:String!,$n:Int!,$after:String){search(query:$q,type:ISSUE,first:$n,after:$after){issueCount pageInfo{hasNextPage endCursor}nodes{...on PullRequest{number title body mergedAt headRefName baseRefName headRefOid baseRefOid repository{defaultBranchRef{name}}additions deletions author{login __typename}mergedBy{login __typename}mergeCommit{oid parents{totalCount}}labels(first:8){nodes{name}}milestone{title}closingIssuesReferences(first:3){nodes{number title repository{nameWithOwner}milestone{title}labels(first:5){nodes{name}}}}files(first:100){pageInfo{hasNextPage endCursor}nodes{path additions deletions}}commits(first:100){totalCount nodes{commit{${COMMIT}}}}}}}}`;

let calls = 0;
async function ask(argv, read, tries) {
  for (let attempt = 1; ; attempt++) {
    const r = await sh('gh', ['api', ...argv], { timeout: 90000 });
    calls++;
    if (r.code === 0) {
      try {
        const found = read(JSON.parse(r.out));
        if (found) return found;
      } catch { /* retried below */ }
    }
    if (r.code === 127) fail('the GitHub CLI (gh) is not installed or not on PATH');
    if (attempt === tries) throw new Error((r.err || r.out).trim().split('\n')[0].slice(0, 200));
    await new Promise((z) => setTimeout(z, 2000 * attempt));
  }
}
async function search(q, after) {
  try {
    return await ask(['graphql', '-f', `query=${QUERY}`, '-F', 'n=40', '-f', `q=${q}`, ...(after ? ['-f', `after=${after}`] : [])], (j) => j.data?.search, 4);
  } catch (e) {
    return fail(`GitHub search failed for "${q}": ${e.message}`);
  }
}

const actor = (a) => (a ? { login: a.login, bot: a.__typename === 'Bot' } : null);
// [oid, first line, authors: [login or null, name, email, date with the author's own offset]]
const commit = (c) => [c.oid, c.messageHeadline, (c.authors?.nodes ?? []).map((a) => [a.user?.login ?? null, a.name ?? '', a.email ?? '', a.date ?? ''])];
const shape = (repo, p) => ({
  repo,
  number: p.number,
  title: p.title,
  body: (p.body || '').slice(0, 1500),
  ...(p.body?.length > 1500 && { tail: p.body.slice(1500) }), // read only for the plan it names
  labels: (p.labels?.nodes ?? []).map((l) => l.name),
  milestone: p.milestone?.title ?? null,
  mergedAt: p.mergedAt,
  head: p.headRefName,
  base: p.baseRefName,
  headOid: p.headRefOid,
  baseOid: p.baseRefOid,
  main: p.repository?.defaultBranchRef?.name ?? null,
  additions: p.additions,
  deletions: p.deletions,
  author: actor(p.author),
  mergedBy: actor(p.mergedBy),
  merge: p.mergeCommit?.oid ?? null,
  mergeParents: p.mergeCommit?.parents?.totalCount ?? 0,
  // [number, title, labels, milestone] of each issue this pull request closes
  issues: (p.closingIssuesReferences?.nodes ?? []).map((i) => [i.number, i.title, (i.labels?.nodes ?? []).map((l) => l.name), i.milestone?.title ?? null, i.repository?.nameWithOwner ?? null]),
  files: (p.files?.nodes ?? []).map((f) => [f.path, f.additions, f.deletions]),
  ...(p.files?.pageInfo?.hasNextPage && { more: p.files.pageInfo.endCursor }), // taken off again once the rest of its files are read
  commitCount: p.commits?.totalCount ?? 0,
  commits: (p.commits?.nodes ?? []).map((n) => commit(n.commit)),
});

// GitHub search returns at most 1,000 results per query, so a busy slice is halved until it fits.
async function slice(repo, a, b) {
  const q = `repo:${repo} is:pr is:merged merged:${a}..${b}`;
  let page = await search(q);
  if (page.issueCount > 1000 && a !== b) {
    const mid = addDays(a, Math.floor(diffDays(a, b) / 2));
    return [...(await slice(repo, a, mid)), ...(await slice(repo, addDays(mid, 1), b))];
  }
  const nodes = [...page.nodes];
  while (page.pageInfo.hasNextPage) {
    page = await search(q, page.pageInfo.endCursor);
    nodes.push(...page.nodes);
  }
  return nodes.filter((p) => p?.number).map((p) => shape(repo, p));
}

// ---- Commits that were already on the main branch when the pull request merged.
// GitHub leaves out of a pull request's list only what was on the branch it merged into. One into a feature or maintenance
// branch that had taken the main branch in also lists everything that came with it, which is other people's finished work.
const compare = (p, from, to, page) => ask([`repos/${p.repo}/compare/${from}...${to}?${page}`], (j) => j.merge_base_commit && j, 2);
/** The newest commit two branches share. The second page of a comparison comes without the diff, so it is quick. */
const shared = async (p, a, b) => (await compare(p, a, b, 'per_page=1&page=2')).merge_base_commit.sha;
/** Every commit in `to` that is not in `from`, however many there are. */
async function added(p, from, to) {
  const oids = new Set();
  for (let page = 1; ; page++) {
    const j = await compare(p, from, to, `per_page=100&page=${page}`);
    for (const c of j.commits) oids.add(c.sha);
    if (oids.size >= j.total_commits) return [...oids];
    if (!j.commits.length) throw new Error('GitHub listed only some of the commits');
  }
}
async function details(p, oids) {
  const found = [];
  for (let i = 0; i < oids.length; i += 100) {
    const some = oids.slice(i, i + 100);
    const q = `query($o:String!,$r:String!){repository(owner:$o,name:$r){${some.map((oid, n) => `c${n}:object(oid:"${oid}"){...on Commit{${COMMIT}}}`).join(' ')}}}`;
    const [o, r] = p.repo.split('/');
    found.push(...await ask(['graphql', '-f', `query=${q}`, '-f', `o=${o}`, '-f', `r=${r}`], (j) => some.map((_, n) => commit(j.data.repository[`c${n}`])), 2));
  }
  return found;
}
// Marks what was already on the main branch, and downloads the pull request's own commits after the first 100. One into the
// main branch has nothing to mark, so most need no request here.
async function settle(p, all) {
  const listed = p.commits.map((c) => c[0]);
  const short = p.commitCount > listed.length;
  let own = listed;
  if (p.base === p.main) own = await added(p, p.baseOid, p.headOid);
  else {
    // The main branch as it stood then is where the last pull request merged into it before this one left it. With none to go
    // by, the main branch of today can still show that nothing came from it, but not whether a commit got there before or after.
    const then = all.findLast((q) => q.repo === p.repo && q.base === q.main && q.merge && q.mergedAt < p.mergedAt)?.merge;
    const newest = await shared(p, then ?? encodeURIComponent(p.main), p.headOid);
    if (newest === p.headOid) own = [];
    else if (short || listed.includes(newest)) {
      const before = new Set(await added(p, newest, await shared(p, p.baseOid, p.headOid))); // on the branch it merged into
      own = (await added(p, newest, p.headOid)).filter((oid) => !before.has(oid));
    }
    if (!then && own.length < p.commitCount) throw new Error(`no earlier pull request into ${p.main} to compare with`);
  }
  if (own.length > p.commitCount || (p.base === p.main && own.length < p.commitCount)) throw new Error('GitHub gives two different counts of its commits');
  p.commits.push(...await details(p, own.filter((oid) => !listed.includes(oid))));
  p.landed = listed.filter((oid) => !own.includes(oid));
}

const began = Date.now();
const slices = [];
for (const repo of repos) {
  for (let a = from; a <= end; a = addDays(a, 15)) {
    const b = addDays(a, 14) < end ? addDays(a, 14) : end;
    slices.push([repo, a, b]);
  }
}
const seen = new Map();
for (const part of await pool(slices, 6, ([repo, a, b]) => slice(repo, a, b))) {
  for (const p of part) seen.set(`${p.repo}#${p.number}`, p);
}
const prs = [...seen.values()].sort((x, y) => x.mergedAt.localeCompare(y.mergedAt));
if (!prs.length) fail(`no merged pull requests in ${repos.join(', ')} between ${from} and ${end}. Check the repository names and that gh can read them.`);
const unsure = [];
await pool(prs.filter((p) => p.base !== p.main || p.commitCount > p.commits.length), 4, async (p) => {
  // One merged before the window is not in the report, so it is not worth a warning.
  try { await settle(p, prs); } catch (e) { if (p.mergedAt.slice(0, 10) >= start) unsure.push([p, e.message]); }
});
// The rest of the files of a big pull request. A few hold thousands, and guessing them from the first 100 can be several times too high.
await pool(prs.filter((p) => p.more), 4, async (p) => {
  const [o, r] = p.repo.split('/'), had = p.files.length;
  try {
    for (let after = p.more; after;) {
      const f = await ask(['graphql', '-f', 'query=query($o:String!,$r:String!,$n:Int!,$after:String!){repository(owner:$o,name:$r){pullRequest(number:$n){files(first:100,after:$after){pageInfo{hasNextPage endCursor}nodes{path additions deletions}}}}}', '-f', `o=${o}`, '-f', `r=${r}`, '-F', `n=${p.number}`, '-f', `after=${after}`], (j) => j.data?.repository?.pullRequest?.files, 3);
      p.files.push(...f.nodes.map((x) => [x.path, x.additions, x.deletions]));
      after = f.pageInfo.hasNextPage ? f.pageInfo.endCursor : null;
    }
  } catch { p.files.length = had; p.cut = true; }
});
for (const p of prs) delete p.more;
writeFileSync(join(dir, 'prs.jsonl'), prs.map((p) => JSON.stringify(p)).join('\n') + '\n');
writeJson(join(dir, 'config.json'), { repos, days: +o.days, lookback: LOOKBACK, start, end, from });
const name = (p) => `${repos.length > 1 ? p.repo : ''}#${p.number}`;
const list = (items) => items.slice(0, 20).join(', ') + (items.length > 20 ? ` and ${items.length - 20} more` : '');
const inWindow = prs.filter((p) => p.mergedAt.slice(0, 10) >= start);
const carried = inWindow.filter((p) => p.landed?.length);
const large = inWindow.filter((p) => p.cut);
console.log(`OK: ${prs.length} merged pull requests from ${repos.join(', ')}, ${from} to ${end}, in ${Math.round((Date.now() - began) / 1000)}s (${calls} requests).`);
if (carried.length) console.log(`Not counted, because it was already on the main branch: ${list(carried.map((p) => `${p.commitCount - p.commits.length + p.landed.length} of the ${p.commitCount} commits in ${name(p)}`))}.`);
if (large.length) console.log(`Size in lines is off, because GitHub gave only the first 100 files; builder time is not affected: ${list(large.map(name))}.`);
if (unsure.length) console.log(`CHECK: builder time may be wrong for ${list(unsure.map((u) => name(u[0])))}: it is not clear which of the listed commits are their own (${unsure[0][1].slice(0, 90)}).`);
console.log(`NEXT: prepare.mjs, with --run ${dir}.`);
