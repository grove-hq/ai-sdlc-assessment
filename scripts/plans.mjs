#!/usr/bin/env node
// Finds what was written down before each piece of new work was built, for an agent to read against the checklist in guide/plans.md.
// It takes a sample spread over the whole time when there are many, and shows each text as it read when the build began wherever GitHub or the tracker keeps that.
//   node scripts/plans.mjs --run DIR [--sample 60] [--github]
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { args, fail, isDocs, isGenerated, need, pool, readJson, runDir, sh } from './lib.mjs';
import { clickupIn, linkedPlan, pagesIn, readSaved, shown } from './links.mjs';
import { isRecord, recordFor, recordsIn } from './records.mjs';
import { LEAST, PLAN_LINES, RECORD, readPlans } from './stages.mjs';

const o = args({ sample: 60 });
const dir = runDir(o);
const P = readJson(need(join(dir, 'prepared.json'), 'Run prepare.mjs first.'));
const N = readJson(need(join(dir, 'numbers.json'), 'Run numbers.mjs first: it says which work is new.'));
const cfg = P.config, multi = cfg.repos.length > 1;
const raw = new Map(readFileSync(join(dir, 'prs.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((p) => [multi ? `${cfg.repos.indexOf(p.repo) + 1}-${p.number}` : String(p.number), p]));

// Comments, the code of an embedded page, and what a review bot adds to a description, are not the author's words.
const clean = (s) => (s || '').replace(/<!doctype html[\s\S]*?<\/html>/gi, '[a page drawn in HTML]').replace(/<!--[\s\S]*?-->/g, '').replace(/^#+ Summary by CodeRabbit[\s\S]*$/m, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
// The whole description. Teams often name the ticket on its last line, past the start the other scripts use.
const full = new Map(), wholeOf = (p) => { if (!full.has(p)) full.set(p, clean(`${p.body || ''}${p.tail || ''}`)); return full.get(p); };

// ---- Pieces of new work: the pull requests that share a plan, or else the group prepare.mjs put them in.
const { plans } = o.github ? { plans: [] } : readPlans(join(dir, 'plans.tsv'));
// A pull request names its plan by the tracker's key, such as ABC-12, in its title, its branch or its description. Things such as UTF-8 look like one too, so a prefix has to turn up often in titles and branches.
const KEY = /(?<![\w-])([A-Z][A-Z0-9]{0,9}-\d{1,6})(?!\w)/g, IN_BRANCH = /(?:^|[/_-])([a-z][a-z0-9]{0,9}?)-?(\d{1,6})(?=[/_-]|$)/gi;
const often = new Map(), count = (k) => often.set(k, (often.get(k) || 0) + 1);
for (const p of raw.values()) for (const k of new Set([...`${p.title}\n${p.head.toUpperCase()}`.matchAll(KEY)].map((m) => m[1].split('-')[0]))) count(k);
const prefixes = new Set(plans.map((p) => p.id.split('-')[0].toUpperCase()));
const known = (k) => prefixes.has(k) || often.get(k) >= 10;
// In a description the key has to be linked, the way trackers have people write it: "Part of ABC-12", "Closes ABC-12", "Ticket: ABC-12" or its address. A bare mention is often about other work.
const LINKED = /(?:\b(?:part of|clos(?:e|es|ed|ing)|fix(?:es|ed)?|resolv(?:e|es|ed)|complet(?:e|es|ed)|implement(?:s|ed)?|deliver(?:s|ed)?|contributes to|refs?|ticket|issue|project|task|story|epic|plan|spec)\b[\s:*_`#[(-]{1,6}|https?:\/\/[^\s)]*\/)([A-Z][A-Z0-9]{0,9}-\d{1,6})(?!\w)/gi;
const address = new Map(), ignore = new Set(P.ignored || []);
// Plans the founder pointed to after the first look, matched by hand: pull request<tab>NAME, with each plan saved in tracker-plans.
const toldAt = join(dir, 'plans-named.tsv'), told = new Map(existsSync(toldAt) ? readFileSync(toldAt, 'utf8').split('\n').filter((l) => l.trim()).map((l) => l.split('\t').map((s) => s.trim())) : []);
const named = (p, body = wholeOf(p)) => {
  for (const m of p.title.matchAll(KEY)) if (known(m[1].split('-')[0])) return m[1];
  for (const m of p.head.matchAll(IN_BRANCH)) if (known(m[1].toUpperCase())) return `${m[1].toUpperCase()}-${m[2].padStart(plans.length ? plans[0].id.split('-')[1].length : 1, '0')}`;
  for (const m of body.matchAll(LINKED)) if (known(m[1].split('-')[0].toUpperCase())) return m[1].toUpperCase();
  const cu = !ignore.has('clickup') && clickupIn(`${p.title} ${p.head}`); if (cu) return cu;
  // Trackers without keys are named by a link, and a link says which plan it is even when its prefix is rare.
  const l = linkedPlan(body, ignore); if (l) address.set(l.name, l.url);
  return l?.name || null;
};
const kind = new Map(N.rows.map((r) => [r[0], r[4]]));
// Docs and release notes describe what was built, and are often written after it, so nobody plans them the way they plan a build.
const linesOf = (p) => p.files.filter((f) => !isGenerated(...f) && !isDocs(f[0])).reduce((s, f) => s + f[1] + f[2], 0);
const began = (p) => p.commits.filter((c) => !/^Merge /.test(c[1])).map((c) => c[2][0]?.[3]).filter(Boolean).map((d) => new Date(d).toISOString()).sort()[0] || p.mergedAt;
// Pull requests that point to the same issue, such as a stack that ships one feature, are one piece. A number that belongs to a pull request in this run is not an issue.
const ISSUE = /(?<![\w/&])#(\d{1,6})\b|https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d{1,6})\b/g;
const issuesIn = (r, text) => [...new Set([...text.matchAll(ISSUE)].filter((m) => m[1] || m[2] === r.repo).map((m) => +(m[1] || m[3])))].filter((n) => !raw.has(multi ? `${cfg.repos.indexOf(r.repo) + 1}-${n}` : String(n)));
const shared = new Map();
for (const p of Object.values(P.prs)) if (kind.get(p.key) === 'new') { const r = raw.get(p.key); for (const n of issuesIn(r, `${r.title} ${wholeOf(r)}`).slice(0, 1)) shared.set(`${r.repo}#${n}`, (shared.get(`${r.repo}#${n}`) || 0) + 1); }
const together = (r) => { const n = issuesIn(r, `${r.title} ${wholeOf(r)}`)[0]; return n && shared.get(`${r.repo}#${n}`) > 1 ? `${r.repo}#${n}` : null; };
const pieces = new Map();
for (const p of Object.values(P.prs)) {
  if (kind.get(p.key) !== 'new') continue;
  const r = raw.get(p.key), id = named(r) || together(r) || p.group;
  if (!pieces.has(id)) pieces.set(id, { id, plan: named(r), prs: [], lines: 0 });
  const x = pieces.get(id); x.prs.push({ key: p.key, r, began: began(r), merged: p.mergedAt }); x.lines += linesOf(r);
}
for (const x of pieces.values()) { x.prs.sort((a, b) => a.began.localeCompare(b.began)); x.began = x.prs[0].began; x.day = x.prs.map((p) => p.merged).sort()[0]; }
// The build can have begun before the first new pull request in it: a fix or a refactor that names the same plan is part of the build.
for (const r of raw.values()) { const x = pieces.get(named(r)); if (x && began(r) < x.began) x.began = began(r); }
const all = [...pieces.values()], big = all.filter((x) => x.lines >= PLAN_LINES).sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
const want = Math.min(+o.sample || 60, big.length);
const picked = Array.from({ length: want }, (_, i) => big[Math.floor(((i + 0.5) * big.length) / want)]);
if (!picked.length) fail(`no new work of ${PLAN_LINES} changed lines or more, so there are no plans to read. Go on without this: the page says so.`);

// ---- What GitHub holds: the issues a piece names, the spec files in its pull requests, and what the pull requests said when they were opened.
async function gh(argv, need = true) {
  for (let i = 0; ; i++) {
    const r = await sh('gh', argv, { timeout: 90000 });
    try { const j = JSON.parse(r.out); if (j.data || !argv.includes('graphql')) return j.data || j; } catch { /* retried below */ }
    if (r.code === 127) fail('the GitHub CLI (gh) is not installed or not on PATH');
    if (i === 2) { if (!need) return null; fail(`GitHub did not return the plans: ${(r.err || r.out).trim().split('\n')[0]}. Run this again later.`); }
    await new Promise((z) => setTimeout(z, 2000 * (i + 1)));
  }
}
const EDITS = 'createdAt body userContentEdits(first:60){nodes{createdAt diff}}';
// The text as it stood at a moment: each edit GitHub keeps holds the whole text after it.
const asOf = (x, at) => {
  const v = (x.userContentEdits?.nodes || []).filter((e) => e.diff).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const then = v.filter((e) => e.createdAt <= at).at(-1) || (x.createdAt <= at ? v[0] : null);
  return then ? then.diff : x.createdAt <= at ? x.body : null;
};
const SPEC = /(^|\/)(?!.*\/?(readme|index|changelog)\.\w+$)\.?(concepts?|specs?|plans?|decisions?|adrs?|prds?|rfcs?|proposals?|designs?|design-docs|requirements)\/.*\.(md|mdx|txt|rst|adoc)$|(^|\/)(prd|spec|plan|rfc|proposal|requirements)([-_.][^/]*)?\.(md|mdx|txt|rst|adoc)$/i;
// Each text has room of its own, so a long plan can't push out what sits above it. The limit is far past most plans, and the run says so when one goes over.
const ROOM = 60000, long = [], cut = (s, n) => (s.length > ROOM ? (long.push(n), `${s.slice(0, ROOM)}\n[cut here]`) : s);

// An issue in another repository of the same owner, such as one repository that holds everyone's plans.
const elsewhere = (r, text) => { const [owner] = r.repo.split('/'); return [...text.matchAll(/(?:https:\/\/github\.com\/|(?<![\w./-]))([\w.-]+)\/([\w.-]+)(?:\/issues\/|#)(\d{1,6})\b/g)].filter((m) => m[1].toLowerCase() === owner.toLowerCase() && `${m[1]}/${m[2]}`.toLowerCase() !== r.repo.toLowerCase()).map((m) => [`${m[1]}/${m[2]}`, +m[3]]); };
// What an issue belongs to: its parent, that one's parent, and so on up. Four levels cover a task in a story in an epic in a theme.
const PARENTS = (n) => (n ? `parent{number title repository{nameWithOwner} ${EDITS} ${PARENTS(n - 1)}}` : '');
const UP = `${PARENTS(4)} milestone{title description createdAt}`;
const climb = (i, at, texts, skip = () => false) => {
  const line = [];
  for (let u = i?.parent; u; u = u.parent) line.push(u);
  for (const u of line) {
    const id = `${u.repository.nameWithOwner}#${u.number}`, t = asOf(u, at);
    if (t !== null && !skip(u) && !texts.some((y) => y.id === id)) texts.push({ from: 'above', id, head: `What this belongs to: GitHub issue ${u.number}, as it read when the build began`, text: `${u.title}\n\n${clean(t)}` });
  }
  const m = i?.milestone, id = m && `milestone ${m.title}`;
  if (m?.description && m.createdAt <= at && !texts.some((y) => y.id === id)) texts.push({ from: 'above', id, head: 'What this belongs to: its GitHub milestone, as it reads today', text: `${m.title}\n\n${clean(m.description)}` });
};
const issueText = (n, i, at) => { const t = asOf(i, at); return t === null ? { from: 'issue', late: true, head: `GitHub issue ${n}, opened after the build began`, text: '' } : { from: 'issue', head: `GitHub issue ${n}, as it read when the build began`, text: `${i.title}\n\n${clean(t)}` }; };
const saved = (name) => { const f = join(dir, 'tracker-plans', `${name}.md`); return existsSync(f) ? readSaved(readFileSync(f, 'utf8')) : null; };

// Every path on a repository's main branch, asked for once and only when a decision record is named. A very large repository's list comes cut short, and then a record may not be found.
const listed = new Map(), pathsOf = (r) => { if (!listed.has(r.repo)) listed.set(r.repo, gh(['api', `repos/${r.repo}/git/trees/${encodeURIComponent(r.main || 'HEAD')}?recursive=1`], false).then((t) => (t?.tree || []).filter((f) => f.type === 'blob').map((f) => f.path))); return listed.get(r.repo); };
// A file as it stood at a moment, or null when it was not there yet.
async function fileAt(repo, path, sha, when) {
  const hist = (await gh(['api', `repos/${repo}/commits?path=${encodeURIComponent(path)}&sha=${encodeURIComponent(sha)}&per_page=100`], false)) || [];
  const at = [...(Array.isArray(hist) ? hist : [])].reverse().map((c) => ({ sha: c.sha, d: new Date(c.commit.author.date).toISOString() })).filter((c) => c.d <= when).at(-1);
  if (!at) return null;
  const f = await gh(['api', `repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${at.sha}`], false);
  return { text: f?.content ? clean(Buffer.from(f.content, 'base64').toString('utf8')) : '' };
}

async function gather(x) {
  const [owner, name] = x.prs[0].r.repo.split('/'), firsts = x.prs.slice(0, 3), texts = [];
  const issueQ = (nums) => nums.map((n) => `i${n}:issueOrPullRequest(number:${n}){__typename ...on Issue{title ${EDITS}}}`).join(' '), ask = (inner) => gh(['api', 'graphql', '-f', `query={repository(owner:"${owner}",name:"${name}"){${inner}}}`]);
  const nums = [...new Set([...x.prs.flatMap((p) => p.r.issues.filter((i) => !i[4] || i[4] === p.r.repo).map((i) => i[0])), ...firsts.flatMap((p) => issuesIn(p.r, `${p.r.title} ${wholeOf(p.r)}`))])].slice(0, 8);
  const d = await ask(`${firsts.map((p) => `p${p.r.number}:pullRequest(number:${p.r.number}){${EDITS}} c${p.r.number}:object(oid:"${p.r.commits[0]?.[0] || p.r.headOid}"){...on Commit{additions deletions}}`).join(' ')} ${issueQ(nums)}`);
  const R = d.repository || {};
  // The rest of each description, past the start the download kept, can name the plan too.
  const whole = firsts.map((p) => [p.r, clean(R[`p${p.r.number}`]?.body)]), more = [...new Set(whole.flatMap(([r, t]) => issuesIn(r, t)))].filter((n) => !nums.includes(n)).slice(0, 8);
  if (more.length) { Object.assign(R, (await ask(issueQ(more))).repository || {}); nums.push(...more); }
  x.plan = x.prs.map((p) => told.get(String(p.key))).find(Boolean) || x.plan || whole.map(([r, t]) => named(r, t)).find(Boolean) || null;
  // What an issue belongs to often holds who it's for and why. Older GitHub servers have no parent issues, so this one may fail.
  const own = nums.filter((n) => R[`i${n}`]?.__typename === 'Issue'), sub = ['-H', 'GraphQL-Features: sub_issues'];
  const over = own.length ? ((await gh(['api', 'graphql', ...sub, '-f', `query={repository(owner:"${owner}",name:"${name}"){${own.map((n) => `i${n}:issue(number:${n}){${UP}}`).join(' ')}}}`], false))?.repository || {}) : {};
  for (const n of own) climb(over[`i${n}`], x.began, texts, (u) => u.repository.nameWithOwner === `${owner}/${name}` && nums.includes(u.number));
  for (const n of nums) {
    const i = R[`i${n}`]; if (i?.__typename !== 'Issue') continue;
    texts.push(issueText(n, i, x.began));
  }
  const far = new Map([...x.prs.flatMap((p) => p.r.issues.filter((i) => i[4] && i[4] !== p.r.repo).map((i) => [i[4], i[0]])), ...whole.flatMap(([r, t]) => elsewhere(r, `${r.title} ${t}`))].map((e) => [e.join('#'), e]));
  for (const [repo, n] of [...far.values()].slice(0, 4)) {
    const [w, m] = repo.split('/'), i = (await gh(['api', 'graphql', ...sub, '-f', `query={repository(owner:"${w}",name:"${m}"){issue(number:${n}){title ${EDITS} ${UP}}}}`], false))?.repository?.issue;
    if (i) { climb(i, x.began, texts); texts.push(issueText(n, i, x.began)); }
  }
  const seen = new Set();
  for (const p of x.prs) for (const [path] of p.r.files) {
    if (!SPEC.test(path) || isRecord(path) || seen.has(path) || seen.size >= 3) continue;
    seen.add(path);
    const f = await fileAt(p.r.repo, path, p.r.headOid, x.began);
    if (!f) texts.push({ from: 'file', late: true, head: `${path}, added after the build began`, text: '' });
    else if (f.text) texts.push({ from: 'file', head: `${path}, as it read when the build began`, text: f.text });
  }
  for (const p of firsts) {
    const q = R[`p${p.r.number}`]; if (!q) continue;
    const first = asOf(q, q.createdAt) ?? q.body, done = p.r.commits.filter((c) => c[2][0]?.[3] && new Date(c[2][0][3]).toISOString() <= q.createdAt).length;
    // Opened before the code was written, a description is a plan. Most are opened when it is done, and describe what was built.
    const c = R[`c${p.r.number}`], had = done === 0 ? 0 : done === 1 && c ? c.additions + c.deletions : Infinity;
    p.early = had <= 0.1 * (p.r.additions + p.r.deletions);
    texts.push({ from: p.early ? 'draft' : 'after', head: `Pull request description, as first written${p.early ? ', before most of the work' : ' once the work was mostly done'}`, text: `${p.r.title}\n\n${clean(first)}` });
  }
  // ---- What the tracker holds, saved by the agent as tracker-plans/<NAME>.md, with everything above it in <NAME>.above.md.
  const t = x.plan && !o.github ? saved(x.plan) : null, up = t && saved(`${x.plan}.above`);
  if (t && !t.closed && !t.other) {
    // A plan first written once the build was under way can't have guided it. Nor can the pull request's description stand in for it.
    x.late = !!t.written && t.written > x.began.slice(0, t.written.length);
    x.edited = !!t.edited && t.edited > x.began.slice(0, 10);
    if (up?.text && !up.closed) texts.unshift({ from: 'above', head: 'What this plan belongs to, such as an epic, a project or a feature', text: clean(up.text) });
    texts.unshift(x.late ? { from: 'tracker', late: true, head: 'The plan in the tracker, first written after the build began', text: '' } : { from: 'tracker', head: `The plan in the tracker${x.edited ? ', edited since the build began' : ''}`, text: clean(t.text) });
  }
  // A page that turned out to be something else names no plan at all.
  if (t?.other) x.plan = null;
  x.asked = !!t; x.unopened = !!t?.closed; x.climbed = !t || t.closed || t.other || x.late || t.top || !!up;
  // A ticket is often one line and a link to the spec. Pages the plan links to are part of it. Pages linked from what sits above count as above.
  x.pages = [];
  if (!o.github && !x.late) for (const from of ['plan', 'above']) {
    const seen = texts.filter((y) => (from === 'above' ? y.from === 'above' : ['tracker', 'issue'].includes(y.from))).map((y) => y.text).join('\n');
    for (const l of pagesIn(seen).filter((l) => l.name !== x.plan && !x.pages.some((p) => p.name === l.name)).slice(0, 3)) {
      const s = saved(l.name), late = s?.written && s.written > x.began.slice(0, s.written.length);
      x.pages.push({ ...l, from, missing: !s, closed: !!s?.closed });
      if (s?.text && !s.closed && !s.other && !late) texts.push({ from: from === 'above' ? 'above' : 'tracker', head: `A page ${from === 'above' ? 'linked from what this belongs to' : 'the plan links to'}${s.edited && s.edited > x.began.slice(0, 10) ? ', edited since the build began' : ''}`, text: clean(s.text) });
    }
  }
  // ---- Decision records its pull requests change, or that they or the plan name by number. They add to a plan, and never stand in for one.
  const r0 = x.prs[0].r, records = new Map(x.prs.flatMap((p) => p.r.files.filter(([f]) => isRecord(f)).map(([f]) => [f, p.r])));
  const said = recordsIn([...x.prs.map((p) => p.r.title), ...x.prs.map((p) => wholeOf(p.r)), ...texts.filter((t) => ['tracker', 'issue', 'file'].includes(t.from)).map((t) => t.text)].join('\n'));
  if (said.length) { const paths = await pathsOf(r0); for (const n of said) { const f = recordFor(n, paths); if (f && !records.has(f)) records.set(f, null); } }
  for (const [path, r] of [...records].slice(0, 6)) {
    if (texts.filter((t) => t.from === 'record').length === 3) break;
    const f = await fileAt((r || r0).repo, path, r ? r.headOid : r0.main || 'HEAD', x.began);
    if (f?.text) texts.push({ from: 'record', head: `${RECORD}${path}, as it read when the build began`, text: f.text });
  }
  x.texts = texts;
}
await pool(picked, 6, gather);

const when = (x) => `build began ${x.began.slice(0, 16)}`, uniq = (l) => [...new Map(l.map((e) => [e[0], e[1]])).values()];
const lookup = o.github ? [] : uniq(picked.filter((x) => x.plan && !x.asked).map((x) => [x.plan, `${x.plan} (${shown(address.get(x.plan)) ? `${address.get(x.plan)}, ` : ''}${when(x)})`]));
const climbs = uniq(picked.filter((x) => !x.climbed).map((x) => [x.plan, x.plan])), pages = uniq(picked.flatMap((x) => x.pages.filter((p) => p.missing).map((p) => [p.name, `${p.name} (${shown(p.url) ? `${p.url}, ` : ''}linked from ${p.from === 'above' ? 'what sits above ' : ''}${x.plan || `piece ${picked.indexOf(x) + 1}`}, ${when(x)})`])));
const out = join(dir, 'plans-to-read');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const RANK = ['tracker', 'issue', 'file', 'draft'];
const index = picked.map((x, i) => {
  x.n = i + 1;
  // What was written before the build is what gets judged. Failing that, a pull request that names a plan nobody here can open shows there was one, and its description is the best record of what it said.
  // A description that names no plan was written about finished work, so it can't show that anything was settled first, and it isn't read.
  const before = x.texts.filter((t) => RANK.includes(t.from) && t.text.length > 40), after = x.texts.filter((t) => t.from === 'after' && t.text);
  const records = x.texts.filter((t) => t.from === 'record'), above = x.texts.filter((t) => t.from === 'above' && t.text), show = (before.length ? before : x.plan && !x.late ? after : []).slice(0, 6), from = before.length ? RANK.find((f) => before.some((t) => t.from === f)) : show.length ? 'named' : 'none';
  // The plan is somewhere nobody here could open: the ticket itself, or a page it hands the spec to. Counting that as missing would blame the team for the report's own blind spot.
  const shut = x.unopened && !before.length ? 'plan' : x.pages.some((p) => p.closed && p.from === 'plan') ? 'page' : x.plan && !x.late && !before.length && after.every((t) => t.text.length <= 40) ? 'plan' : null;
  if (show.length) writeFileSync(join(out, `${String(x.n).padStart(3, '0')}.md`), [`=== The work, by its pull requests' titles ===\n\n${x.prs.slice(0, 8).map((p) => p.r.title).join('\n')}`, ...[...above.slice(0, 6), ...show, ...records].map((t) => `=== ${t.head} ===\n\n${cut(t.text, x.n)}`)].join('\n\n') + '\n');
  return { n: x.n, plan: x.plan, from, ...(shut && { shut }), above: above.length > 0, ...(records.length && { records: records.length }), after: from === 'none' && (x.late || after.length > 0), edited: !!x.edited, began: x.began.slice(0, 10), at: x.began, day: x.day, lines: x.lines, prs: x.prs.map((p) => p.key) };
});
// Leave those out, unless so few would be left that there is no score at all. Then a description stands in for a ticket nobody could open, as it does with no tracker connected.
const stays = index.filter((x) => !x.shut).length >= LEAST.read;
for (const x of index) if (x.shut && !stays && x.from !== 'none') delete x.shut;
for (const x of index) if (x.shut) rmSync(join(out, `${String(x.n).padStart(3, '0')}.md`), { force: true });
const shut = index.filter((x) => x.shut).length, toRead = index.filter((x) => !x.shut && x.from !== 'none'), topped = toRead.filter((x) => x.above).length;
writeFileSync(join(dir, 'plans-sample.json'), JSON.stringify({ end: cfg.end, pieces: all.length, small: all.length - big.length, big: big.length, items: index }));
const by = Object.fromEntries(RANK.concat('named', 'none').map((f) => [f, index.filter((x) => !x.shut && x.from === f).length]).filter(([, n]) => n));
console.log(`${all.length} pieces of new work, ${all.length - big.length} of them under ${PLAN_LINES} lines and left out. ${picked.length} of the other ${big.length} were checked for a plan: ${Object.entries(by).map(([k, n]) => `${n} ${k}`).join(', ')}.`);
if (long.length) console.log(`NOTE: a text ran past ${ROOM} characters and was cut in ${[...new Set(long)].map((n) => `${String(n).padStart(3, '0')}.md`).join(', ')}.`);
{ const l = index.filter((x) => x.records && !x.shut), only = l.filter((x) => x.from === 'none').length; if (l.length) console.log(`RECORDS: ${l.length} pieces have a decision record from before the build.${only ? ` ${only} of them ${only === 1 ? 'has' : 'have'} nothing else, so ${only === 1 ? 'it counts' : 'they count'} as having no plan: a record says how, not who it's for.` : ''}`); }
if (lookup.length) console.log(`LOOKUP: ${lookup.length} plans are named in a tracker. Where the founder said you may, save each as tracker-plans/<NAME>.md the way guide/run.md says, then run this again:\n  ${lookup.join('\n  ')}`);
if (climbs.length) console.log(`ABOVE: ${climbs.length} saved plans don't say what they belong to. Go up from each one to the top, and save all of it as tracker-plans/<NAME>.above.md. When nothing sits above one, put "Above: none" on the first line of its own file. Then run this again: ${climbs.join(', ')}`);
if (pages.length) console.log(`PAGES: ${pages.length} pages are linked from plans. Save each as tracker-plans/<NAME>.md the way guide/run.md says, then run this again:\n  ${pages.join('\n  ')}`);
if (shut) console.log(`LEFT OUT: ${shut} pieces whose plan is somewhere you couldn't open. They don't count for or against the team. Tell the founder which tool to connect or say yes to.`);
if (toRead.length * 2 < index.length - shut && !told.size) console.log(`ASK: a plan was found for only ${toRead.length} of ${index.length - shut} pieces of new work. Ask the founder where plans are kept, the way guide/run.md says.`);
if (toRead.length) console.log(`${topped} of the ${toRead.length} files to read start with something above the plan.`);
if (!toRead.length) { console.log(`OK: no plan from before a build could be found, so there is nothing to read. Leave plans-read.tsv empty: ${join(dir, 'plans-read.tsv')}.`); writeFileSync(join(dir, 'plans-read.tsv'), ''); } else console.log(`OK: wrote ${out}. Read them against guide/plans.md, write plans-read.tsv, and run numbers.mjs again.`);
