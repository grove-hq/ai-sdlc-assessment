#!/usr/bin/env node
// Everything that isn't judgement, done once: who built what, how much of its builders' days each pull request took,
// which pull requests belong together, and the files the labellers read.
//   node scripts/prepare.mjs --run DIR [--batch 60] [--agents login,branch/] [--ignore grove]
import { askAbout, toolsIn } from './links.mjs';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { about, shareOut } from './helpers.mjs';
import { AGENT_OWNED, DAY_HOURS, HTML, addDays, args, copiesIn, diffDays, fail, isGenerated, isUpdater, routineBots, need, nice, readJson, runDir, show, writeJson } from './lib.mjs';

const o = args({ batch: 60 });
const dir = runDir(o);
const cfg = readJson(need(join(dir, 'config.json'), 'Run fetch.mjs first.'));
const raw = readFileSync(need(join(dir, 'prs.jsonl'), 'Run fetch.mjs first.'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const multi = cfg.repos.length > 1;
const keyOf = (p) => (multi ? `${cfg.repos.indexOf(p.repo) + 1}-${p.number}` : String(p.number));
const ignore = new Set(String(o.ignore || '').toLowerCase().split(',').filter(Boolean));

// ---- Who is a person. Dependency bots are left out; a coding agent's work is credited to a person.
// A release a bot prepares only moves version numbers and collects release notes, whatever the bot is called.
const isRelease = (p) => !!p.author?.bot && (/^(changeset-release\/|release-please--)/.test(p.head || '') || /^(\w+(\([^)]*\))?!?:\s*)?(version packages|release (main|v?\d))/i.test(p.title));
const AGENT = /\[bot\]|^(claude|copilot|cursor|cursoragent|devin|codex|sweep|jules|openhands|aider|amp|factory-droid)(-|$)|\b(bot|agent)\b|noreply@anthropic\.com|bot@|agent@/i;
// Bots that only carry text or files from one place to another. Nobody chose what they wrote, so with no person behind them they are left out.
const ROUTINE = /crowdin|weblate|transifex|lokalise|l10n|i18n|translat|(^|[-_])sync([-_]|$)/i;
// What the person said writes on its own: a login, or a branch it always uses, such as nightly/, when it commits under someone's name.
const extraAgents = new Set(String(o.agents || '').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean));
const ownBranch = [...extraAgents].filter((x) => x.endsWith('/')), byBranch = (p) => ownBranch.some((x) => (p.head || '').toLowerCase().startsWith(x));
const botLogins = new Set();
for (const p of raw) for (const a of [p.author, p.mergedBy]) if (a?.bot) botLogins.add(a.login.toLowerCase());
const isAgent = (login, name = '', email = '') => {
  const l = (login || '').toLowerCase();
  return botLogins.has(l) || extraAgents.has(l) || AGENT.test(login || '') || (!login && (AGENT.test(name) || AGENT.test(email)));
};
// A person is known by login; a commit with no login falls back to its email, which often maps to one.
const loginByEmail = new Map();
for (const p of raw) for (const c of p.commits) for (const [login, , email] of c[2]) if (login && email) loginByEmail.set(email.toLowerCase(), login);
const person = ([login, name, email]) => {
  if (isAgent(login, name, email)) return null;
  return (login || loginByEmail.get(email.toLowerCase()) || email || name || '').toLowerCase() || null;
};

// ---- Grove's own tags. Ignored on request, so a team that already plans in Grove can be read as one that doesn't yet.
const scrub = (s) => (ignore.has('grove')
  ? s.replace(/<!--\s*grove:(\w+)[^>]*-->[\s\S]*?<!--\s*\/grove:\1\s*-->/gi, ' ').replace(/<!--\s*grove:\w+[^>]*-->[\s\S]*$/i, ' ').replace(/<!--\s*grove[\s\S]*?-->/gi, ' ').replace(/^.*\bgrove:\S+.*$/gim, ' ').replace(/https?:\/\/\S*grovehq\.app\S*/gi, ' ')
    .replace(/\b(part of|closes|completes|delivers|for)\s+P-\d{1,5}\b[.,;:]?/gi, ' ').replace(/\bP-\d{1,5}\b[:.]?/gi, ' ')
  : s);

const inWindow = (p) => p.merged >= cfg.start && p.merged <= cfg.end;
let depBots = 0;
const routine = new Set(routineBots(raw.filter((p) => !isUpdater(p.author, p.head)), extraAgents));
const prs = [];
for (const { tail, ...p } of raw) {
  if (isUpdater(p.author, p.head) || routine.has(p.author?.login?.toLowerCase()) || isRelease(p)) { if (inWindow({ merged: p.mergedAt.slice(0, 10) })) depBots++; continue; }
  const landed = new Set(p.landed); // already on the main branch when this merged, so someone else's finished work
  prs.push({ ...p, commits: p.commits.filter((c) => !landed.has(c[0])), key: keyOf(p), merged: p.mergedAt.slice(0, 10), title: scrub(p.title).replace(/\s+/g, ' ').trim() || p.title, body: scrub(p.body),
    head: ignore.has('grove') ? p.head.replace(/(^|[/_-])p-?\d{1,5}(?=[/_-]|$)/gi, '$1').replace(/-{2,}/g, '-').replace(/\/-/g, '/').replace(/-$/, '') : p.head });
}

// ---- A commit shared by stacked or roll-up pull requests is counted once, in the smallest one that holds it.
const smaller = (a, b) => (a.commits.length - b.commits.length || a.commitCount - b.commitCount || a.mergedAt.localeCompare(b.mergedAt)) < 0;
const holder = new Map();
for (const p of prs) {
  for (const c of p.commits) {
    const cur = holder.get(c[0]);
    if (!cur || smaller(p, cur)) holder.set(c[0], p);
  }
}
// Squashing or rebasing a pull request puts new copies of its commits on the branch. A release from that branch to the main
// one lists the copies, which stay with the pull request they came from. A rebase keeps each first line and author's time.
const pushed = new Set(raw.filter((q) => q.commits.some((c) => c[0] === q.merge)).map((q) => q.merge)); // landed as it was, so no copy
const made = new Map(raw.filter((q) => q.merge && !pushed.has(q.merge)).map((q) => [q.merge, q]));
const copied = (c) => `${c[2][0]?.[3]}\t${c[1]}`;
for (const p of prs) {
  for (const c of p.commits) {
    const from = made.get(c[0]);
    if (!from) continue;
    holder.set(c[0], from);
    if (from.mergeParents !== 1) continue;
    const originals = new Set(from.commits.map((d) => d[0]));
    const same = new Set(from.commits.map(copied));
    for (const d of p.commits) if (same.has(copied(d)) && !originals.has(d[0])) holder.set(d[0], from);
  }
}
// A release branch gets finished work copied onto it, which is counted already in the pull request it came from, so each copy stays with that one.
const cameFrom = new Map(cfg.repos.map((r) => [r, copiesIn(raw.filter((q) => q.repo === r))]));
for (const p of prs) for (const c of p.commits) { const from = cameFrom.get(p.repo)?.(c[1], p); if (from) holder.set(c[0], from); }

// ---- Credit. The pull request's owner is the person who wrote most of it, or who opened or merged what an agent wrote.
const credit = { 'the commits name a person': 0, 'an agent wrote it and a co-author is named': 0, 'an agent wrote it for the person who opened it': 0, 'an agent wrote it, credited to whoever merged': 0, 'an agent wrote and merged it': 0, 'no person found': 0 };
const ownDays = new Map(); // pr key -> [[builder, day, commits]]
const dayHours = new Map(); // builder and day -> the clock hours that hold a commit of theirs
const hourOf = (iso) => new Date(iso).toISOString().slice(0, 13); // for an agent's own hours, below
for (const p of prs) {
  const own = p.commits.filter((c) => holder.get(c[0]) === p && !/^Merge (branch|pull request|remote-tracking)/.test(c[1]));
  // How much of it is its own work. Its files show everything it holds, so its lines are counted by this share, or work that landed elsewhere would be counted twice.
  const held = p.commits.filter((c) => !/^Merge (branch|pull request|remote-tracking)/.test(c[1])).length + (p.landed?.length ? Math.max(p.landed.length, p.commitCount - p.commits.length) : 0);
  p.mine = held ? +(own.length / held).toFixed(3) : 1;
  p.rollup = own.length === 0 && (p.commits.length > 0 || p.landed?.length > 0);
  // Pressing "Update branch" on an agent's pull request adds a merge under the person's name. They wrote none of it.
  const written = p.commits.filter((c) => !/^Merge (branch|pull request|remote-tracking)/.test(c[1]));
  const tally = (pick) => {
    const t = new Map();
    for (const c of written) for (const who of pick(c[2]).map(person).filter(Boolean)) t.set(who, (t.get(who) || 0) + 1);
    return [...t.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  };
  const fromCommits = tally((authors) => authors.slice(0, 1));
  const fromCoauthors = fromCommits ? null : tally((authors) => authors.slice(1));
  const author = p.author && !isAgent(p.author.login) ? p.author.login.toLowerCase() : null;
  const merger = p.mergedBy && !isAgent(p.mergedBy.login) ? p.mergedBy.login.toLowerCase() : null;
  p.owner = fromCommits || fromCoauthors || author || merger;
  const alone = !p.owner && !!p.author && isAgent(p.author.login) && !ROUTINE.test(p.author.login);
  if (inWindow(p) && (p.commits.length || !p.landed?.length)) credit[fromCommits ? 'the commits name a person' : fromCoauthors ? 'an agent wrote it and a co-author is named' : author ? 'an agent wrote it for the person who opened it' : merger ? 'an agent wrote it, credited to whoever merged' : alone ? 'an agent wrote and merged it' : 'no person found']++;
  p.byAgent = !fromCommits || byBranch(p);
  // An agent wrote it and an agent or a bot merged it, so there is nobody to credit. It shipped all the same, so it counts, under no builder.
  p.agentOnly = alone;
  if ((!p.owner && !p.agentOnly) || p.rollup) continue;
  // Builder time follows a person's own commits: a commit under a person's name is the best sign GitHub has that they
  // were there. An agent's commits show the agent's time, and merging what an agent wrote takes a person a moment, so a
  // pull request no person committed to takes no builder time. It still counts as merged, under whoever opened or merged it.
  const cells = new Map();
  const mark = (who, when) => { const k = `${who}\t${when.slice(0, 10)}`; cells.set(k, (cells.get(k) || 0) + 1); (dayHours.get(k) ?? dayHours.set(k, new Set()).get(k)).add(when.slice(0, 13)); }; // the author's own calendar day and clock hour, in their own time zone
  for (const c of own) { const first = c[2][0]; const who = !byBranch(p) && first && person(first); if (who && first[3]) mark(who, first[3]); }
  ownDays.set(p.key, [...cells.entries()].map(([k, n]) => [...k.split('\t'), n]));
  // An agent's own hours are counted for each pull request, since agents run side by side.
  p.withAgent = !p.byAgent && own.some((c) => c[2].some((a) => isAgent(...a)));
  p.agentHours = new Set(own.filter((c) => c[2][0]?.[3] && (byBranch(p) || isAgent(...c[2][0]))).map((c) => hourOf(c[2][0][3]))).size;
}

// ---- Time. Each clock hour that holds a person's commit is one part in DAY_HOURS of a builder-day, up to one day, and
// the day is shared across that day's pull requests by commits. How many hours hold a commit says how full the day was:
// a day with one small commit is not a day of building, and a day of commits from morning to night is not two.
const dayPart = (k) => Math.min(DAY_HOURS, dayHours.get(k).size) / DAY_HOURS;
const dayTotal = new Map();
for (const cells of ownDays.values()) for (const [who, d, n] of cells) dayTotal.set(`${who}\t${d}`, (dayTotal.get(`${who}\t${d}`) || 0) + n);
const builderIds = new Map();
const bid = (who) => builderIds.get(who) ?? builderIds.set(who, `b${builderIds.size + 1}`).get(who);
const period = (d) => (d < cfg.start || d > cfg.end ? -1 : Math.min(2, Math.floor(diffDays(cfg.start, d) / (cfg.days / 3))));
const contrib = []; // [pull request, builder, day, share of that day]: who put how much of which day into what
for (const p of prs) {
  p.days = 0;
  const mine = [];
  for (const [who, d, n] of ownDays.get(p.key) || []) {
    const share = (n / dayTotal.get(`${who}\t${d}`)) * dayPart(`${who}\t${d}`);
    p.days += share;
    mine.push([p.key, bid(who), d, +share.toFixed(5)]);
  }
  if (inWindow(p)) contrib.push(...mine);
}

// ---- Tickets, issues and project links a pull request names. Used when they are there; nothing depends on them.
const window = prs.filter(inWindow);
const words = (slug) => (slug || '').replace(/[-_]+/g, ' ').trim();
const LINKS = [
  ['linear', 'ticket', /https?:\/\/linear\.app\/[^\s/)]+\/issue\/([A-Za-z][A-Za-z0-9]*-\d+)(?:\/([a-z0-9-]+))?/gi],
  ['linear', 'project', /https?:\/\/linear\.app\/[^\s/)]+\/project\/()([a-z0-9-]+?)(?:-[0-9a-f]{8,})?(?=[\s/)\]]|$)/gi],
  ['jira', 'ticket', /https?:\/\/[^\s/)]+\.atlassian\.net\/browse\/([A-Za-z][A-Za-z0-9]*-\d+)()/gi],
  ['shortcut', 'ticket', /https?:\/\/app\.shortcut\.com\/[^\s/)]+\/story\/(\d+)(?:\/([a-z0-9-]+))?/gi],
  ['shortcut', 'project', /https?:\/\/app\.shortcut\.com\/[^\s/)]+\/epic\/()(?:\d+\/)?([a-z0-9-]+)?/gi],
  ['asana', 'ticket', /https?:\/\/app\.asana\.com\/\d+\/\d+\/(\d+)()/gi],
  ['clickup', 'ticket', /https?:\/\/app\.clickup\.com\/t\/([a-z0-9]+)()/gi],
  ['trello', 'ticket', /https?:\/\/trello\.com\/c\/([A-Za-z0-9]+)(?:\/\d+-([a-z0-9-]+))?/gi],
];
const STOP = new Set(['FIX', 'FEAT', 'FEATURE', 'BUG', 'PR', 'V', 'RELEASE', 'HOTFIX', 'CHORE', 'PATCH', 'REVERT', 'UPDATE', 'BUMP', 'TEST', 'WIP', 'PART', 'STEP', 'PHASE', 'UTF', 'SHA', 'ISO', 'GPT', 'HTTP', 'ES', 'NODE', 'PYTHON', 'REACT', 'VUE', 'NEXT', 'RC', 'TLS', 'RFC', 'CVE', 'COVID', 'X', 'WCAG', 'BASE', 'TOP', 'ISSUE', 'TASK', 'DOCS', 'REFACTOR', 'CLAUDE', 'CURSOR', 'CODEX']);
// A prefix counts as a ticket prefix once enough pull requests carry it, so "UTF-8" in one title starts nothing.
const seenPrefix = new Map();
if (!ignore.has('keys')) {
  for (const p of window) {
    const found = new Set();
    for (const m of p.title.matchAll(/\b([A-Z][A-Z0-9]{0,9})-\d{1,6}\b/g)) found.add(m[1]);
    const b = (p.head.split('/').pop() || '').match(/^([a-z][a-z0-9]{0,9})-\d{1,6}(-|$)/i);
    if (b) found.add(b[1].toUpperCase());
    for (const f of found) if (!STOP.has(f)) seenPrefix.set(f, (seenPrefix.get(f) || 0) + 1);
  }
}
const prefixes = [...seenPrefix.entries()].filter(([, n]) => n >= Math.max(3, window.length * 0.01)).map(([f]) => f);
const KEY = prefixes.length ? new RegExp(`\\b(${prefixes.join('|')})-(\\d{1,6})\\b`, 'i') : null;
// tracker.tsv is optional: KEY, ticket title, project or epic. An agent with a tracker connected can write it.
const tracker = new Map();
if (existsSync(join(dir, 'tracker.tsv'))) {
  for (const l of readFileSync(join(dir, 'tracker.tsv'), 'utf8').split('\n')) {
    const [k, title, project] = l.split('\t').map((x) => (x || '').trim());
    if (k) tracker.set(k.toUpperCase(), { title, project });
  }
}
for (const p of window) {
  p.ticket = null; p.project = null;
  const ctx = [];
  for (const [src, kind, re] of LINKS) {
    if (ignore.has(src)) continue;
    for (const m of p.body.matchAll(re)) {
      if (kind === 'ticket') { p.ticket ??= m[1].toUpperCase(); if (m[2]) ctx.push(`ticket: ${words(m[2])}`); } else if (m[2]) { p.project ??= words(m[2]); ctx.push(`project: ${words(m[2])}`); }
    }
  }
  const m = KEY && (p.title.match(KEY) || p.head.match(KEY) || p.body.match(KEY));
  if (m) p.ticket = `${m[1].toUpperCase()}-${m[2]}`;
  if (!ignore.has('issues')) for (const [n, title, labels, milestone] of p.issues) { p.ticket ??= `#${n}`; ctx.push(`issue: ${title}`); if (labels.length) ctx.push(`labels: ${labels.join(', ')}`); if (milestone) ctx.push(`milestone: ${milestone}`); }
  const looked = p.ticket && tracker.get(p.ticket);
  if (looked?.title) ctx.unshift(`ticket: ${looked.title}`);
  if (looked?.project) { p.project = looked.project; ctx.unshift(`project: ${looked.project}`); }
  if (p.labels.length) ctx.push(`labels: ${p.labels.join(', ')}`);
  if (p.milestone) ctx.push(`milestone: ${p.milestone}`);
  p.context = [...new Set(ctx)].join(' · ');
}

// ---- Groups: pull requests that share a project, a ticket, an issue or a branch stem are one piece of work.
// A stem made only of words like "build" or "fix" says nothing about what the work was, so it groups nothing.
const GENERIC = new Set(['build', 'design', 'fix', 'fixes', 'feature', 'feat', 'update', 'updates', 'chore', 'test', 'tests', 'wip', 'spec', 'plan', 'work', 'changes', 'patch', 'dev', 'main', 'develop', 'staging', 'release', 'hotfix', 'bugfix', 'refactor', 'cleanup', 'docs', 'misc', 'tmp', 'temp', 'new', 'branch', 'review', 'followup', 'follow', 'up', 'draft', 'impl', 'implementation']);
const stemOf = (head) => {
  const s = (head.split('/').pop() || '').toLowerCase().replace(/-[0-9a-f]{5,}$/, '').replace(/-(v|part|pt|step)?-?\d+$/, '').replace(/^-+|-+$/g, '');
  return s.length >= 6 && s.split(/[-_]/).some((w) => w.length > 2 && !GENERIC.has(w)) ? s : null;
};
const stems = new Map();
for (const p of window) if (!p.ticket && !p.project) { const s = stemOf(p.head); if (s) stems.set(s, (stems.get(s) || 0) + 1); }
const byGroup = new Map();
for (const p of window) {
  const s = stemOf(p.head);
  const gk = p.project ? `project:${p.project.toLowerCase()}` : p.ticket ? `ticket:${p.ticket}` : s && stems.get(s) > 1 ? `stem:${s}` : `one:${p.key}`;
  if (!byGroup.has(gk)) byGroup.set(gk, []);
  byGroup.get(gk).push(p);
}

// ---- What a reader or labeller sees: no ticket ids and no links.
const stripIds = (s) => (KEY ? s.replace(new RegExp(KEY.source, 'gi'), '') : s).replace(/\(?#\d+\)?/g, '').replace(/[([]\s*[,;]?\s*[)\]]/g, '');
const cleanTitle = (t) => {
  const s = stripIds(t).replace(/^[\s:·\-–—[\]()]+/, '').replace(/\s+/g, ' ').replace(/\s*[:\-–—]\s*$/, '').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : t.trim();
};
const oneLine = (s, n) => stripIds(s).replace(/[\t\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const snippet = (b) => oneLine(b.replace(/<!--[\s\S]*?-->/g, ' ').replace(HTML, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, ' ').replace(/[#*`>|_]+/g, ' '), 500);
const folderOf = (p, path) => { const parts = path.split('/'); return `${multi ? `${p.repo.split('/')[1]}: ` : ''}${parts.slice(0, Math.min(3, parts.length - 1)).join('/') || '(root)'}`; };
const lines = (p) => p.files.filter((f) => !isGenerated(...f)).reduce((s, f) => s + f[1] + f[2], 0);
// The files a pull request changed most. A title often leaves out what the files make plain, so the labeller gets both.
const changedMost = (p) => {
  const l = p.files.filter((f) => !isGenerated(...f)).sort((a, b) => b[1] + b[2] - a[1] - a[2]);
  return `${l.slice(0, 6).map((f) => `${multi ? `${p.repo.split('/')[1]}: ` : ''}${f[0]}`).join(', ')}${l.length > 6 ? `, and ${l.length - 6} more` : ''}`;
};

const counted = (p) => inWindow(p) && (p.owner || p.agentOnly) && !p.rollup;
const groups = {};
const ordered = [...byGroup.entries()].map(([gk, ps]) => ({ gk, ps: ps.filter(counted) })).filter((g) => g.ps.length)
  .map((g) => ({ ...g, days: g.ps.reduce((s, p) => s + p.days, 0) })).sort((a, b) => (b.ps.length > 1) - (a.ps.length > 1) || b.days - a.days);
ordered.forEach((g, i) => {
  const id = `g${i + 1}`;
  g.ps.sort((a, b) => a.mergedAt.localeCompare(b.mergedAt));
  for (const p of g.ps) p.group = id;
  const biggest = [...g.ps].sort((a, b) => b.days - a.days)[0];
  const named = g.gk.startsWith('project:') ? g.ps[0].project : tracker.get(g.ps[0].ticket)?.title;
  groups[id] = { planned: g.gk.startsWith('project:') || g.gk.startsWith('ticket:'), days: +g.days.toFixed(3), prs: g.ps.map((p) => p.key), ref: g.gk.startsWith('ticket:') ? g.gk.slice(7) : '', title: named ? cleanTitle(named) : cleanTitle(biggest.title) };
});

// ---- Files for the labellers. A group stays in one file so its bet is decided once.
rmSync(join(dir, 'batches'), { recursive: true, force: true });
mkdirSync(join(dir, 'batches'), { recursive: true });
mkdirSync(join(dir, 'labels'), { recursive: true });
const size = Math.max(10, +o.batch);
const files = [[]];
for (const g of ordered) {
  if (files.at(-1).length && files.at(-1).length + g.ps.length > size) files.push([]);
  for (const p of g.ps) files.at(-1).push([p.key, p.group, cleanTitle(p.title), snippet(p.body), changedMost(p), oneLine(p.context, 160)].join('\t'));
}
files.forEach((rows, i) => writeFileSync(join(dir, 'batches', `${String(i + 1).padStart(2, '0')}.tsv`), rows.join('\n') + '\n'));

// ---- A sample to propose areas from, before any labelling.
const win = window.filter(counted).sort((a, b) => a.mergedAt.localeCompare(b.mergedAt));
const every = Math.max(1, Math.floor(win.length / 120));
const folderLines = new Map();
for (const p of win) for (const f of p.files) if (!isGenerated(...f)) folderLines.set(folderOf(p, f[0]), (folderLines.get(folderOf(p, f[0])) || 0) + f[1] + f[2]);
const top = [...ordered].sort((a, b) => b.days - a.days).slice(0, 25);
writeFileSync(join(dir, 'sample.txt'), [
  'PULL REQUEST TITLES, SPREAD EVENLY ACROSS THE WINDOW',
  ...win.filter((_, i) => i % every === 0).slice(0, 120).map((p) => `- ${cleanTitle(p.title)}`),
  '',
  'FOLDERS WITH THE MOST CHANGED LINES',
  ...[...folderLines.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([f, n]) => `- ${f} (${n} lines)`),
  '',
  'THE LARGEST GROUPS OF WORK',
  ...top.flatMap((g) => [`- ${g.ps[0].group}: ${show('builderDays', g.days)}, ${g.ps.length} pull requests`, ...[...g.ps].sort((a, b) => b.days - a.days).slice(0, 4).map((p) => `    ${cleanTitle(p.title)}`)]),
].join('\n') + '\n');
// The tickets behind the most time, for an agent that can look them up in the team's tracker.
const wanted = [...new Set(top.flatMap((g) => g.ps.map((p) => p.ticket)).filter((t) => t && !t.startsWith('#') && !tracker.has(t)))];
writeFileSync(join(dir, 'tickets.txt'), wanted.join('\n') + (wanted.length ? '\n' : ''));

// ---- What the later scripts need. Builders are numbered, never named.
const out = {};
for (const p of prs) {
  out[p.key] = { key: p.key, repo: cfg.repos.indexOf(p.repo), number: p.number, title: cleanTitle(p.title), merged: p.merged, mergedAt: p.mergedAt, period: period(p.merged), planned: Boolean(p.ticket || p.project), context: p.context || '',
    owner: p.owner ? bid(p.owner) : p.agentOnly ? AGENT_OWNED : null, byAgent: p.byAgent, rollup: p.rollup, days: +p.days.toFixed(4), agentHours: p.agentHours || 0, withAgent: Boolean(p.withAgent), group: p.group || null, lines: lines(p), ...(p.mine < 1 && { mine: p.mine }), merge: p.merge, mergeParents: p.mergeParents,
    oids: p.commits.map((c) => c[0]), heads: p.commits.map((c) => c[1]) };
}
if (!contrib.length) fail('no pull request in the window has a commit under a person\'s name, so there is no builder time to count. The kit reads time from people\'s own commits; where an agent account makes every commit, it has nothing to go on.');
const builders = new Set(contrib.map((c) => c[1])); // the people with builder time: someone who only merged what an agent wrote is not one
const keyed = win.filter((p) => p.ticket || p.project).length;
const third = cfg.days / 3;
const periods = [0, 1, 2].map((i) => { const a = addDays(cfg.start, Math.round(i * third)); const b = i === 2 ? cfg.end : addDays(cfg.start, Math.round((i + 1) * third) - 1); return { start: a, end: b, label: `${nice(a)} – ${nice(b)}` }; });
const totalDays = win.reduce((s, p) => s + p.days, 0);
const left = { depBots, rollups: window.filter((p) => p.rollup).length, noPerson: window.filter((p) => !p.owner && !p.agentOnly).length };
// `unit` and `dayHours` say how time was counted. A run prepared by a kit that counted it another way lacks one of them,
// and numbers.mjs asks for this script again.
writeJson(join(dir, 'prepared.json'), { unit: 'day', dayHours: DAY_HOURS, config: cfg, periods, prs: out, groups, contrib, tracker: prefixes, ignored: [...ignore],
  counts: { fetched: raw.length, counted: win.length, builders: builders.size, builderDays: +totalDays.toFixed(1), ...left, byAgent: win.filter((p) => p.byAgent).length, keyed, groups: ordered.filter((g) => g.ps.length > 1).length, batches: files.length, credit } });

console.log(`OK: ${win.length} pull requests by ${builders.size} people, about ${Math.round(totalDays)} builder-days, ${cfg.start} to ${cfg.end}.`);
console.log(`Left out: ${left.depBots} from bots that update versions${routine.size ? ` (${[...routine].join(', ')} among them: each makes one small change over and over. If one is an agent that builds things, run this again with --agents and its name)` : ''}, ${left.rollups} roll-ups of other pull requests, ${left.noPerson} with no person behind them.`);
console.log(`Credit: ${Object.entries(credit).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join('; ')}.`);
console.log(`AGENTS: ${win.filter((p) => p.byAgent).length} pull requests that agents wrote alone. Ask the founder whether anything else does, as guide/areas.md says.`);
console.log(`Tickets: ${Math.round((100 * keyed) / Math.max(1, win.length))}% of pull requests name a ticket, issue or project${prefixes.length ? ` (${prefixes.join(', ')})` : ''}${ignore.size ? `; ignored: ${[...ignore].join(', ')}` : ''}. ${ordered.filter((g) => g.ps.length > 1).length} groups hold more than one pull request.`);
console.log(askAbout(toolsIn(win.map((p) => `${p.title}\n${p.head}\n${p.body || ''}`), ignore), prefixes, win.length));
console.log(`Wrote ${files.length} files in ${join(dir, 'batches')}, ${join(dir, 'sample.txt')}${wanted.length ? ` and ${join(dir, 'tickets.txt')} (${wanted.length} tickets worth looking up, once the founder says you may)` : ''}.`);
const texts = files.map((rows, i) => ({ name: String(i + 1).padStart(2, '0'), size: Buffer.byteLength(rows.join('\n')) })), helpers = shareOut(texts), use = about(texts);
const usd = (n) => `$${Math.max(1, Math.round(n))}`, mil = (n) => (n / 1e6).toFixed(1);
console.log(`USE: about ${mil(use.light.tokens)} to ${mil(use.heavy.tokens)} million new tokens for the whole run with ${use.helpers} helpers in all (${helpers.length} to label now, ${use.helpers - helpers.length} to read later), or ${usd(use.light.dollars)} to ${usd(use.heavy.dollars)} at Claude's list prices. The high end is an agent with many tools and apps connected. Reading long plans from a tracker adds to it.`);
console.log(`LABELLERS: ${helpers.length}, once areas.json is written. ${helpers.map((h, i) => `Labeller ${i + 1}: ${[h.first.length && `${h.first.join(', ')} into labels/`, h.second.length && `${h.second.join(', ')} into labels2/`].filter(Boolean).join('; ')}.`).join(' ')}`);
console.log(`NEXT: ask about the trackers now. Meanwhile, start rework.mjs, reviews.mjs and practices.mjs in the background, all at once, with --run ${dir}. Then propose areas from sample.txt.`);
