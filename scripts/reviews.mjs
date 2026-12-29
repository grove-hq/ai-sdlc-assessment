#!/usr/bin/env node
// Downloads when each pull request was opened, made ready, reviewed and closed. The report uses it to show where pull
// requests wait and how many are open at once, and leaves both out when this has not run.
//   node scripts/reviews.mjs --run DIR
import { join } from 'node:path';
import { addDays, args, diffDays, fail, need, pool, readJson, runDir, sh, writeJson } from './lib.mjs';
import { FORGOTTEN, lookedClean, passedByAi } from './waits.mjs';

const dir = runDir(args());
const P = readJson(need(join(dir, 'prepared.json'), 'Run prepare.mjs first.'));
const cfg = P.config;
let calls = 0;

async function gh(query, vars = {}) {
  for (let attempt = 0; ; attempt++) {
    const argv = ['api', 'graphql', '-f', `query=${query}`];
    for (const [k, v] of Object.entries(vars)) if (v) argv.push('-f', `${k}=${v}`);
    const r = await sh('gh', argv, { timeout: 90000 });
    calls++;
    // One pull request gh cannot read fails the call but still returns the others.
    try { const j = JSON.parse(r.out); if (j.data) return j.data; } catch { /* retried below */ }
    if (r.code === 127) fail('the GitHub CLI (gh) is not installed or not on PATH');
    if (attempt === 3) fail(`GitHub did not return the review times: ${(r.err || r.out).trim().split('\n')[0]}. Run this again later, or go on without it: the report leaves out where pull requests wait.`);
    await new Promise((z) => setTimeout(z, 3000 * (attempt + 1)));
  }
}

const began = Date.now();
// ---- When each merged pull request became ready, was reviewed and was approved.
const EVENT = { ReadyForReviewEvent: 'ready', ConvertToDraftEvent: 'draft', ReviewRequestedEvent: 'asked' };
const FIELDS = 'number createdAt author{login} reviews(first:60){nodes{state submittedAt author{login __typename}}} comments(first:20){nodes{body author{login __typename}}} commits(last:1){nodes{commit{statusCheckRollup{contexts(first:50){nodes{__typename ...on CheckRun{name conclusion title} ...on StatusContext{context state description}}}}}}} timelineItems(first:60,itemTypes:[READY_FOR_REVIEW_EVENT,CONVERT_TO_DRAFT_EVENT,REVIEW_REQUESTED_EVENT]){nodes{__typename ...on ReadyForReviewEvent{createdAt} ...on ConvertToDraftEvent{createdAt} ...on ReviewRequestedEvent{createdAt}}}';
const counted = Object.values(P.prs).filter((p) => p.period >= 0 && p.owner && !p.rollup);
const batches = cfg.repos.flatMap((repo, i) => {
  const mine = counted.filter((p) => p.repo === i);
  return Array.from({ length: Math.ceil(mine.length / 25) }, (_, k) => [repo, mine.slice(k * 25, k * 25 + 25)]);
});
const prs = {};
await pool(batches, 4, async ([repo, list]) => {
  const [owner, name] = repo.split('/');
  const d = await gh(`query($owner:String!,$name:String!){repository(owner:$owner,name:$name){${list.map((p) => `p${p.number}:pullRequest(number:${p.number}){${FIELDS}}`).join(' ')}}}`, { owner, name });
  for (const p of list) {
    const x = d.repository?.[`p${p.number}`];
    if (!x) continue;
    prs[p.key] = {
      opened: x.createdAt,
      events: x.timelineItems.nodes.filter((e) => EVENT[e.__typename]).map((e) => [EVENT[e.__typename], e.createdAt]),
      // Only other people's reviews: not the author's own, and not a bot's.
      reviews: x.reviews.nodes.filter((r) => r.submittedAt && r.author && r.author.__typename !== 'Bot' && r.author.login !== x.author?.login).map((r) => [r.state, r.submittedAt]),
      // When an AI reviewer gave its first one, kept apart so it never counts as a person's.
      ai: x.reviews.nodes.filter((r) => r.submittedAt && r.author?.__typename === 'Bot').map((r) => r.submittedAt).sort()[0] || null,
      // And whether one said in a comment that it had looked and found nothing. The comment itself is not kept.
      clean: lookedClean(x.comments.nodes.filter((c) => c.author).map((c) => [c.author.login, c.author.__typename === 'Bot', c.body]))
        // Some leave only a check that passed. Which check it was is not kept either.
        || passedByAi((x.commits?.nodes[0]?.commit.statusCheckRollup?.contexts.nodes || []).map((c) => [c.name || c.context, c.conclusion || c.state, c.title || c.description])),
    };
  }
});

// ---- Every pull request that was open at some point in the window, merged or not.
const SEARCH = 'query($q:String!,$after:String){search(query:$q,type:ISSUE,first:100,after:$after){issueCount pageInfo{hasNextPage endCursor}nodes{...on PullRequest{createdAt closedAt author{login}}}}}';
async function slice(repo, a, b) {
  const q = `repo:${repo} is:pr created:${a}..${b}`;
  let page = (await gh(SEARCH, { q })).search;
  if (page.issueCount > 1000 && a !== b) {
    const mid = addDays(a, Math.floor(diffDays(a, b) / 2));
    return [...(await slice(repo, a, mid)), ...(await slice(repo, addDays(mid, 1), b))];
  }
  const nodes = [...page.nodes];
  while (page.pageInfo.hasNextPage) { page = (await gh(SEARCH, { q, after: page.pageInfo.endCursor })).search; nodes.push(...page.nodes); }
  return nodes.filter((p) => p?.createdAt).map((p) => [p.createdAt, p.closedAt, p.author?.login ?? '']);
}
const slices = [];
for (const repo of cfg.repos) for (let a = addDays(cfg.start, -FORGOTTEN); a <= cfg.end; a = addDays(a, 15)) slices.push([repo, a, addDays(a, 14) < cfg.end ? addDays(a, 14) : cfg.end]);
const DEP_BOT = /^(dependabot|renovate|snyk|greenkeeper|depfu|scala-steward|pre-commit-ci|imgbot|allcontributors|semantic-release|release-please|github-actions)/i;
const open = (await pool(slices, 4, ([repo, a, b]) => slice(repo, a, b))).flat().filter((p) => !DEP_BOT.test(p[2])).map((p) => p.slice(0, 2));

writeJson(join(dir, 'reviews.json'), { prs, open });
console.log(`OK: review times for ${Object.keys(prs).length} of ${counted.length} pull requests, in ${Math.round((Date.now() - began) / 1000)}s (${calls} requests).`);
