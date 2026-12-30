import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** `--key value` pairs; a key with no value is `true`. */
export function args(defaults = {}) {
  const out = { ...defaults };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) fail(`unexpected argument "${a[i]}"`);
    const next = a[i + 1];
    out[a[i].slice(2)] = next === undefined || next.startsWith('--') ? true : a[++i];
  }
  return out;
}

/** Every script ends on one line an agent can act on: `OK: …` or `ERROR: …`. */
export function fail(msg) {
  console.log(`ERROR: ${msg}`);
  process.exit(1);
}

export function runDir(o) {
  // The tool was called "software factory audit" until December 2026, so a folder from then is still found.
  const old = 'software-factory-audit', d = typeof o.run === 'string' ? o.run : !existsSync('ai-sdlc-assessment') && existsSync(old) ? old : 'ai-sdlc-assessment';
  mkdirSync(d, { recursive: true });
  // The folder usually sits inside someone's repository. This hides all of it from their git, the kit's clone included,
  // and never a repository itself, when the run is pointed at the top of one.
  if (!existsSync(join(d, '.gitignore')) && !existsSync(join(d, '.git'))) writeFileSync(join(d, '.gitignore'), '*\n');
  return d;
}

export const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

export function writeJson(p, v) {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(`${p}.tmp`, JSON.stringify(v));
  renameSync(`${p}.tmp`, p);
}

export function need(p, hint) {
  if (!existsSync(p)) fail(`${p} is missing. ${hint}`);
  return p;
}

export const day = (d) => d.toISOString().slice(0, 10);
const utc = (s) => Date.parse(`${s}T00:00:00Z`);
/** What a run is held against: its own benchmarks.json, or the kit's. The named company is left out when the team is that company. */
export function benchmarks(dir, repos) {
  const own = join(dir, 'benchmarks.json');
  const B = readJson(existsSync(own) ? own : new URL('../benchmarks.json', import.meta.url));
  if (B.peer?.owner && repos.every((r) => r.startsWith(`${B.peer.owner}/`))) delete B.peer;
  // A founder can set their own healthy level for a kind of work. It holds whatever the company's stage.
  const mine = said(dir).healthy || {}, errors = [];
  for (const [id, l] of Object.entries(mine)) {
    if (!HAS_LEVEL.includes(id)) errors.push(`healthy: "${id}" is not one of ${HAS_LEVEL.join(', ')}`);
    else if (!(Array.isArray(l) && l.length === 2 && l.every((v) => typeof v === 'number' && v >= 0 && v <= 100) && l[0] < l[1])) errors.push(`healthy: "${id}" must be the lowest and highest share, such as [10, 25]`);
    // Rework is held to the share of changed code that rewrote recent code, so that is the level a founder sets: healthy up to its top, borderline for two points more.
    else if (id === 'rework') { for (const s of Object.keys(B.kinds?.rewritten?.limits || {})) B.kinds.rewritten.limits[s] = [l[1], l[1] + 2]; }
    else for (const at of Object.values(B.kinds?.healthy || {})) at[id] = l;
  }
  if (errors.length) failAll(errors, 'ideal.json');
  if (Object.keys(mine).length) B.kinds.own = Object.keys(mine);
  return B;
}
const HAS_LEVEL = ['new', 'invest', 'lights', 'rework'];
/** What the founder told the agent, in ideal.json: the company's stage, the split they want, and any healthy level of their own. */
export const said = (dir) => { const path = join(dir, 'ideal.json'); return existsSync(path) ? readJson(path) : {}; };

/** What each change button on the report sends to the agent, as [label, prompt], from the numbers the report shows. */
export function changes(D) {
  const END = "Talk it through with me before you change anything. Then follow \"When the founder wants something changed\" in the kit's guide/run.md: change only what we agree, rebuild the report and update it where I already have it. Don't download anything again, and don't label every pull request again.";
  const ask = (label, ...parts) => [label, [...parts, END].join('\n\n')], lines = (l) => l.map((x) => `- ${x}`).join('\n'), report = 'my AI SDLC assessment';
  const at = D.stages.find((s) => s.id === D.stage), levels = D.healthy.kinds[D.stage] || {}, range = ([lo, hi]) => (hi >= 100 ? `${lo}% or more` : lo <= 0 ? `${hi}% or less` : `${lo} to ${hi}%`);
  const bets = D.rows.filter((r) => r[3] === 'bet'), wants = D.ideal && (Object.keys(D.ideal.bets).length || D.ideal.none), off = D.split && D.split[1];
  const rewritten = D.rewritten?.limits[D.stage] ? [`Rework: the target is ${D.rewritten.limits[D.stage][0]}% or less of the changed code rewriting recent code, got ${D.rewritten.share}%`] : [];
  return {
    ...(at && { stage: ask('Change', `I want to change the company stage in ${report}. It sets the targets and the levels each stage is scored on.`, `It is set to: ${at.pick}.\nIt could be:\n${lines(D.stages.filter((s) => s !== at).map((s) => s.pick))}`) }),
    ...(D.hasBets && {
      ideal: ask(wants ? 'Change what I expected' : 'Set what I expect', `I want to ${wants ? 'change' : 'set'} the split I expect across my bets in ${report}.`, `What it shows now:\n${lines([...bets.map((r) => `${r[1]}: ${D.ideal?.bets[r[0]] ? `expected ${D.ideal.bets[r[0]][0]}%, ` : 'nothing expected, '}got ${r[2]}%`), `Not on a bet: ${D.ideal?.none ? `expected ${D.ideal.none[0]}%, ` : 'nothing expected, '}got ${off}%`])}`),
      bets: ask('Reclassify work', `Some work in ${report} counts toward the wrong bet, or should or shouldn't count toward one.`, 'Show me what counts toward each bet, and what is on none, biggest first. I will tell you what to move.'),
      // Offered only where enough pull requests name a ticket or project for it to change anything, or where it is already on.
      ...((D.byProject || D.tickets >= 10) && { projects: D.byProject
        ? ask('Stop placing by project', `I want ${report} to stop placing work by the project it belongs to.`, 'It is on now: work our tracker ties to one project counts as a whole toward the bet you placed that project on. Show me which projects that moved, and what the split across my bets would be without it.')
        : ask('Place by project', `I want ${report} to place work by the project it belongs to in our tracker, and not only by the part of the product it touched.`, 'It is off now. Show me the projects our pull requests name and the bet you would place each one on, and what that does to the split across my bets.') }),
    }),
    areas: ask('Reclassify work', `Some work in ${report} is under the wrong part of the product, or a part should be split, merged or renamed.`, 'Show me each part and the pieces in it, biggest first. I will tell you what to change.'),
    ...(Object.keys(levels).length && { levels: ask('Change the targets', `I want to change the target share for a kind of work in ${report}.`, `What it shows now:\n${lines([...D.kinds.filter((k) => levels[k[0]]).map((k) => `${k[1]}: the target is ${range(levels[k[0]])}, got ${k[2]}%`), ...rewritten])}`) }),
    kinds: ask('Reclassify work', `Some work in ${report} is marked as the wrong kind.`, `The kinds are ${D.kinds.map((k) => k[1].toLowerCase()).join(', ')}. Show me the biggest work under each one, a line each. I will tell you what to move.`),
  };
}
/** How recent a line has to be for changing it to count as rework: merged in the 21 days before, the window LinearB's benchmark uses. */
export const RECENT_DAYS = 21;
/** Which counts rework.json keeps for each pull request. A file from a kit that kept fewer is counted again. */
export const REWORK_COUNTS = 2;
/** What a pull request did to the recent code it changed or removed. Only the last two are rework. Clean-up is platform work taking out
 *  what a change left behind: a flag, an old path, a one-off script. New work that adds at least twice what it removes is building on
 *  what just merged, and anything else in new work replaced it. A fix to recent code is rework whatever its size. */
export const REWROTE = { cleanup: 'Clean-up', built: 'Built on recent work', replaced: 'Replaced recent work', fix: 'Fixes to recent work' };
export const COUNTED = ['replaced', 'fix'];
export const rewroteAs = (kind, removed, added) => (kind === 'invest' ? 'cleanup' : kind !== 'new' ? 'fix' : !removed || added >= 2 * removed ? 'built' : 'replaced');
// Clock hours with a person's commit that make one whole builder-day. The method notes call one of them an eighth.
export const DAY_HOURS = 8;
/** How a share of changed code that rewrote recent code sits against its two limits: healthy up to the first, needing action past the second. */
export const rewrittenIs = (limits, v) => (!limits || v == null ? '' : Math.round(v) <= limits[0] ? 'good' : Math.round(v) <= limits[1] ? 'near' : 'bad');
/** How many changed lines a part of the product or a bet needs before its rewritten share is judged: over the window, and in the last period. */
export const JUDGED_LINES = { window: 1000, period: 500 };
/** And the least share of builder time it needs, as the page rounds it. Under this it is too small for its rewriting to be worth a plan, so it gets no flag. */
export const JUDGED_TIME = 3;
/** For one group of pull requests, each { rewrote, recent, part, changed, period, days }: the share of its changed lines that replaced or fixed
 *  recent code, over the window and in each period, and the builder-days that went on it. `all` is every change to recent code, the measure
 *  the published benchmark uses, and `parts` splits it four ways. */
export const rewrittenIn = (list) => {
  const lines = (l) => l.reduce((t, r) => t + r.changed, 0), rewrote = (l) => l.reduce((t, r) => t + r.rewrote, 0), rate = (l) => { const c = lines(l); return c ? pct((100 * rewrote(l)) / c) : null; };
  const all = lines(list), by = [0, 1, 2].map((q) => list.filter((r) => r.period === q)), recent = (l) => l.reduce((t, r) => t + (r.recent || 0), 0);
  return { lines: all, share: rate(list), p: by.map(rate), last: lines(by[2]), lastRewrote: rewrote(by[2]), days: list.reduce((t, r) => t + (r.days || 0), 0),
    all: all ? pct((100 * recent(list)) / all) : null, parts: Object.fromEntries(Object.keys(REWROTE).map((k) => [k, all ? pct((100 * recent(list.filter((r) => r.part === k))) / all) : 0])) };
};
/** Where such a group stands. Its last period decides when it holds enough code to judge, so the flag says how things are now. One that was over
 *  the healthy level across the window and is at it in the last period is easing, and so is one that was over the action limit and has too little
 *  code lately to judge. With too little code to judge at all, or too little builder time to matter, it gets no flag. */
export const rewrittenState = (limits, x) => { if (!limits || x.share == null || x.lines < JUDGED_LINES.window || (x.time != null && Math.round(x.time) < JUDGED_TIME)) return '';
  const now = x.last >= JUDGED_LINES.period ? rewrittenIs(limits, x.p[2]) : '', whole = rewrittenIs(limits, x.share);
  return now === 'good' ? (whole === 'good' ? 'good' : 'easing') : now || (whole === 'bad' ? 'easing' : whole); };
/** The same count for every part of the product and, with bets, for every bet and for work on none. Rows are { area, col, days, period, rewrote, changed }.
 *  Each also gets `time`, its share of builder time, so a reader can tell whether it is big enough to matter. */
export const rewrittenWhere = (rows, areas, bets) => {
  const total = rows.reduce((t, r) => t + (r.days || 0), 0);
  const of = (id, name, mine) => { const { days, ...x } = rewrittenIn(mine); return { id, name, ...x, time: total ? pct((100 * days) / total) : null }; }, has = (x) => x.lines > 0;
  return { areas: areas.map((a) => of(a.id, a.name, rows.filter((r) => r.area === a.id))).filter(has),
    bets: bets.length ? [...bets.map((b) => of(b.id, b.name, rows.filter((r) => r.col === b.id))), of('NOBET', 'Not on a bet', rows.filter((r) => RESERVED[r.col]))].filter(has) : [] };
};
/** How a kind's share sits against its healthy level. A share that meets the level as the page prints it is healthy, so the label never
 *  contradicts the number beside it. Otherwise it goes by the range the share could land in: healthy when the whole range is inside, needing action when
 *  the whole range is further out than `closeTo` allows, and otherwise a flag that says which side it is on, or that it could be either. */
/** How far past a target still counts as close: the same rule as a bet against the share the founder expected. */
export const closeTo = (edge, m) => (m ? Math.max(m.points, m.share * edge) : 0);
export const kindIs = (level, margin, lo, hi, share) => (!level ? '' : (share != null && Math.round(share) >= level[0] && Math.round(share) <= level[1]) || (lo >= level[0] && hi <= level[1]) ? 'good' : hi < level[0] ? (hi < level[0] - closeTo(level[0], margin) ? 'bad-low' : 'low') : lo > level[1] ? (lo > level[1] + closeTo(level[1], margin) ? 'bad-high' : 'high') : 'near');
/** Hours in words. */
export const saysHours = (h, kind = '') => { if (h === null) return 'too few to say'; const n = Math.round(h); return n < 1 ? `under 1 ${kind}hour` : `${n} ${kind}hour${n === 1 ? '' : 's'}`; };
// Badges and buttons that bots put in a description are HTML that says nothing about the work, and would fill the room its words need.
export const HTML = /<\/?(a|b|br|code|details|div|em|h[1-6]|hr|i|img|kbd|li|ol|p|picture|pre|source|span|strong|sub|summary|sup|table|tbody|td|th|thead|tr|ul|video)(\s[^<>]*)?(>|$)/gi;
export const addDays = (s, n) => day(new Date(utc(s) + n * 864e5));
export const diffDays = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const nice = (s) => `${+s.slice(8, 10)} ${MONTHS[+s.slice(5, 7) - 1]}`;

export function sh(cmd, argv, opts = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, argv, { cwd: opts.cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    const out = [];
    const err = [];
    p.stdout.on('data', (d) => out.push(d));
    p.stderr.on('data', (d) => err.push(d));
    p.stdin.on('error', () => {});
    p.stdin.end(opts.input ?? '');
    const timer = opts.timeout ? setTimeout(() => p.kill('SIGKILL'), opts.timeout) : null;
    const finish = (code) => {
      if (timer) clearTimeout(timer);
      resolve({ code, out: Buffer.concat(out).toString('utf8'), err: Buffer.concat(err).toString('utf8') });
    };
    p.on('close', finish);
    p.on('error', (e) => { err.push(Buffer.from(String(e))); finish(127); });
  });
}

/** Run `fn` over `items`, `n` at a time, keeping order. */
export async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.max(1, Math.min(n, items.length)) }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k], k);
    }
  }));
  return out;
}

/** Seeded, so a rerun on the same inputs gives the same numbers. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lockfiles, snapshots, generated and vendored code, and exported data say nothing about where time went. */
const GENERATED = /(^|\/)(pnpm-lock\.yaml|package-lock\.json|packages\.lock\.json|bun\.lockb|gradle\.lockfile|go\.sum)$|\.lock$|\.snap$|\.min\.(js|css)$|\.(csv|tsv|map)$|(^|\/)(_generated|__generated__|vendor|node_modules|dist|build)\/|(^|\/)meta\/(\d+_snapshot|_journal)\.json$|\.generated\.|\.pb\.go$/;
// Nobody writes this many lines of one file by hand in one pull request: it is a data list or a tool's output under a name the pattern does not know.
const DATA_LINES = 5000;
export const isGenerated = (file, added = 0, removed = 0) => GENERATED.test(file) || Math.max(added, removed) > DATA_LINES;

export const pct = (v) => Math.round(v * 10) / 10;

// ---- Shared by numbers, check and page.

// Time that no bet covers is still sorted by what kind of work it was.
export const RESERVED = { NONE: 'No bet: new work', PLATFORM: 'No bet: platform investment', LIGHTS: 'No bet: keeping the lights on', REWORK: 'No bet: rework', OUTSIDE: 'Outside the strategy' };
/** The kind of work each of those columns holds. With no bets named, they are the four kinds and go by those names. */
export const HOLDS = { NONE: 'new', PLATFORM: 'invest', LIGHTS: 'lights', REWORK: 'rework' };
export const KINDS = { new: 'New work', invest: 'Platform investment', lights: 'Keeping the lights on', rework: 'Rework' };
/** Each kind's share of builder time in whole numbers that add up to 100. New work is rounded as usual, and the others share out what is left, so none is more than one from its own rounding. rows: [kind, days]. */
export const kindShares = (rows) => {
  const all = rows.reduce((t, [, d]) => t + d, 0), raw = (k) => (all ? (100 * rows.filter(([x]) => x === k).reduce((t, [, d]) => t + d, 0)) / all : 0);
  const fresh = Math.round(raw('new')), rest = Object.keys(KINDS).filter((k) => k !== 'new').map((k) => [k, raw(k)]), out = { new: fresh, ...Object.fromEntries(rest.map(([k, v]) => [k, Math.floor(v)])) };
  if (all) rest.sort((a, b) => (b[1] % 1) - (a[1] % 1)).slice(0, 100 - Object.values(out).reduce((t, v) => t + v, 0)).forEach(([k]) => { out[k]++; });
  return out;
};
/** What each kind means, in the words the report prints. `N` is the rework window in days. */
export const KIND_SAYS = {
  new: 'Builds or changes what the product does for the people who use it, including a feature\'s design document, the parts of it they cannot see yet, and work that makes the product more reliable or more secure for them.',
  invest: 'Work the team chose to do so that its own later work is faster or goes wrong less often, with the product doing the same as before: refactors, tests, build and deploy tooling, documents about how the team builds.',
  lights: 'Work the team had to do to keep what is already shipped working: fixing defects, security and dependency updates, repairing data, unblocking a broken build.',
  rework: 'A fix that mostly rewrites lines the team merged in the N days before. It is counted here and not under keeping the lights on.',
};
/** The label a labeller writes, and the kind it counts as. A `fix` becomes rework when the line check says so. */
export const LABEL_KINDS = { new: 'new', invest: 'invest', keep: 'lights', fix: 'lights' };

/** What the founder said before seeing any numbers: the share they want each bet to get (`bets`, by name), the share for work on no bet
 *  (`none`). Null when they were not asked or skipped it. A `guess` left in the file by an older run is ignored. */
export function ideals(dir, A) {
  const path = join(dir, 'ideal.json');
  if (!existsSync(path) || !A.bets.length) return null;
  const I = readJson(path), errors = [], byId = {};
  const ok = (v) => typeof v === 'number' && v >= 0 && v <= 100;
  for (const [name, v] of Object.entries(I.bets || {})) {
    const bet = A.bets.find((b) => [b.name, b.id].some((x) => x.toLowerCase() === name.trim().toLowerCase()));
    if (!bet) errors.push(`bets: "${name}" is not the name of a bet in areas.json (${A.bets.map((b) => b.name).join(', ')})`);
    else if (!ok(v)) errors.push(`bets: "${name}" must be a number from 0 to 100`);
    else byId[bet.id] = v;
  }
  if (I.none != null && !ok(I.none)) errors.push('none: must be a number from 0 to 100');
  const sum = Object.values(byId).reduce((s, v) => s + v, I.none ?? 0);
  if (sum > 105 || (I.none != null && Object.keys(byId).length === A.bets.length && sum < 95)) errors.push(`the shares add up to ${sum}, not 100; ask the founder which to change`);
  if (errors.length) failAll(errors, 'ideal.json');
  return Object.keys(byId).length || I.none != null ? { bets: byId, none: I.none ?? null } : null;
}
/** Who a pull request belongs to when an agent wrote it and no person opened or merged it: nobody on the team. */
export const AGENT_OWNED = 'agent';
// ---- Bots that keep versions up to date. Nobody decides what they write, so their pull requests are left out.
const UPDATERS = 'dependabot|renovate|snyk|greenkeeper|depfu|scala-steward|pre-commit-ci|mergify|imgbot|allcontributors|semantic-release|release-please';
const DEP_BOT = new RegExp(`^(${UPDATERS}|github-actions)`, 'i'), RENAMED = new RegExp(`(^|[-_])(${UPDATERS})([-_\\[]|$)`, 'i');
/** Whether a pull request is a version bot's: by the bot's name, by the name a company gave its own copy, such as acme-renovate, or by the branch it always uses. */
export const isUpdater = (author, head = '') => DEP_BOT.test(author?.login || '') || (!!author?.bot && (RENAMED.test(author.login) || /^(renovate|dependabot)\//.test(head)));
const CODER = /(^|[-_])(claude|copilot|cursor|cursoragent|devin|codex|sweep|jules|openhands|aider|amp|factory)([-_\[]|$)/i;
/**
 * A company's own bots that make one small change over and over, such as pinning a version after each release. They are told from an agent that builds things by
 * what they do: 8 in 10 of their pull requests start with the same word and touch the same file, few files each. Returns their logins, lower case.
 */
export const routineBots = (prs, keep = new Set()) => {
  const by = new Map(), often = (l) => { const n = new Map(); for (const x of l) n.set(x, (n.get(x) || 0) + 1); return Math.max(0, ...n.values()); };
  for (const p of prs) { const l = p.author?.bot && p.author.login.toLowerCase(); if (l && !keep.has(l) && !CODER.test(l)) by.set(l, [...(by.get(l) || []), p]); }
  return [...by].filter(([, l]) => l.length >= 5 && often(l.map((p) => p.title.toLowerCase().split(/\s+/)[0])) >= 0.8 * l.length
    && often(l.flatMap((p) => [...new Set(p.files.map((f) => f[0].split('/').pop()))])) >= 0.8 * l.length && l.filter((p) => p.files.length <= 3).length >= 0.8 * l.length).map(([k]) => k);
};
/** Whether a file is words for people to read, such as release notes or a docs page, and not part of what runs. */
export const isDocs = (path) => /\.(md|mdx|markdown|rst|adoc)$/i.test(path) || /(^|\/)(docs?|documentation|changelogs?|release-notes)\//i.test(path);
/** How a share sits against the founder's ideal: on target within 3 points or 15% of it, close within 5 points or 30%, off beyond that. */
export const against = (share, ideal) => { const d = Math.round(share) - ideal, a = Math.abs(d); return a <= Math.max(3, 0.15 * ideal) ? 'good' : a <= Math.max(5, 0.3 * ideal) ? 'near' : d < 0 ? 'low' : 'high'; };

// Whether the two sections on speed are about the team. Headcount is no test: a small team that reviews all its work has waits worth reading.
/** A figure per builder is one person's number until this many people each built this much of what counts as full time here. */
export const STEADY = { people: 3, of: 1 / 3 };
/** Where pull requests wait says little about a team's work until someone else approves this share of what it merges. */
export const REVIEWED = 50;
/**
 * Finds the pull request a commit was copied from, by the first line GitHub gives a squashed one: its title and number, "Fix the date (#12)".
 * A long line comes cut short with its number gone, and is then matched by its start when only one title fits. The title is checked beside a number too, by its first three words
 * since titles get edited, because a commit can also name a pull request it only follows up.
 */
export function copiesIn(prs) {
  const plainly = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), start = (s) => plainly(s).split(' ').slice(0, 3).join(' '), byNumber = new Map(prs.map((q) => [q.number, q])), titles = prs.map((q) => [plainly(q.title), q]);
  return (line, p) => {
    const m = line.match(/^(.+?) ?\(#(\d+)\)(?: ?\(#\d+\))*$/), before = (q) => q && q.number !== p.number && q.mergedAt < p.mergedAt;
    if (m) { const q = byNumber.get(+m[2]); return before(q) && start(q.title) === start(m[1]) ? q : null; }
    const cut = /…$/.test(line) && plainly(line.replace(/ ?(\(#?\d*)?…$/, '')), l = cut && cut.length >= 40 ? titles.filter(([t, q]) => t.startsWith(cut) && before(q)) : [];
    return l.length === 1 ? l[0][1] : null;
  };
}

/** Whether the figures per builder, and the waits, are about the team, so the page can score them. mergesBy: the same for each period, since a quiet month can have one or two people building. */
export const mainPage = (M, W) => { const before = M.steady == null, merges = before || M.steady >= STEADY.people, waits = !!W?.stages?.length && (M.reviewed == null || M.reviewed >= REVIEWED); return { merges, waits, mergesBy: M.steadyBy ? M.steadyBy.map((n) => merges && n >= STEADY.people) : [merges, merges, merges] }; };

/** A number as the report shows it. The last part of its name says what kind of number it is. */
export function show(name, v) {
  const last = name.split('.').pop();
  if (typeof v !== 'number') return String(v);
  if (/^(share|p[123]|lo|hi)$/.test(last)) return `${Math.round(v)}%`;
  if (last === 'change') return `${Math.abs(Math.round(v))} points`;
  if (last === 'builderDays') { const n = v < 10 ? Math.round(v * 10) / 10 : Math.round(v); return `${n.toLocaleString('en-US')} builder-day${n === 1 ? '' : 's'}`; }
  if (last === 'hours') return `${Math.round(v).toLocaleString('en-US')} hours`;
  if (last === 'waited') return saysHours(v, name.startsWith('wait.') ? 'working ' : '');
  if (/^(perBuilderWeek|openPerBuilder)$/.test(last)) return v.toFixed(1);
  if (last === 'builders') return Number.isInteger(v) ? String(v) : v.toFixed(1);
  return Math.round(v).toLocaleString('en-US');
}

/** Words as they are compared: without quote marks, dash styles or line breaks. */
const flat = (s) => String(s).replace(/[“”"‘’'`*_]/g, '').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();

/** Checks a quote against strategy.md: what is wrong with it, one line each. */
export function strategyCheck(dir) {
  const file = join(dir, 'strategy.md');
  const strategy = existsSync(file) ? flat(readFileSync(file, 'utf8')) : null;
  return (text) => (strategy === null ? ['strategy.md is missing from the run folder, so the quote cannot be checked']
    : String(text).split(/\s*(?:\.\.\.|…)\s*/).filter((x) => flat(x).length > 3 && !strategy.includes(flat(x))).map((x) => `"${x.slice(0, 70)}" is not in strategy.md word for word`));
}

/** Finds the builders' names in text the report prints, and takes them out. */
export function teammates(dir, A, titles) {
  const file = join(dir, 'prs.jsonl');
  const [logins, names] = [new Set(), new Set()];
  const product = new Set(JSON.stringify(A).toLowerCase().split(/[^\p{L}\p{N}-]+/u));
  const add = (login, name) => {
    if (/bot|claude|copilot|cursor|github|agent|codex|devin|renovate/i.test(`${login} ${name}`)) return; // a tool, not a person
    const words = String(name || '').split(/[\s.]+/);
    // A short login of plain letters is as likely to be a word, so it is matched the way a name is.
    if (login && !/^[a-z]{1,4}$/i.test(login)) logins.add(login); else if (login) words.push(login);
    for (const w of words) if (/^\p{L}[\p{L}'-]{2,}$/u.test(w)) names.add(w[0].toUpperCase() + w.slice(1));
  };
  for (const l of existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : []) {
    const p = JSON.parse(l);
    add(p.author?.login); add(p.mergedBy?.login);
    for (const c of p.commits) for (const a of c[2]) add(a[0], a[1]);
  }
  // A name that is also an everyday word in the team's titles ("mark", "will") counts only as "Mark's".
  const everyday = new Set(titles.join('\n').match(/(?<![\p{L}\p{N}-])\p{Ll}+(?![\p{L}\p{N}-])/gu));
  const known = (set) => [...set].filter((n) => !product.has(n.toLowerCase())).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const any = known(logins).map((n) => [...n].map((c) => (/[a-z]/i.test(c) ? `[${c.toLowerCase()}${c.toUpperCase()}]` : c)).join(''));
  const one = [...any, ...known(names).map((n) => (everyday.has(n.toLowerCase()) ? `${n}(?=['’]s)` : n))].sort((a, b) => b.length - a.length).join('|');
  const rx = one ? new RegExp(`(?<![\\p{L}\\p{N}_-])@?(?:${one})(?:\\s+(?:${one}))*(?![\\p{L}\\p{N}_-])`, 'gu') : null;
  return { found: (text) => (rx ? [...new Set(String(text).match(rx))] : []), hide: (text) => (rx ? String(text).replace(rx, (_, at) => (at ? 'a teammate' : 'A teammate')) : String(text)) };
}

/** prepared.json, areas.json and every label file, with each problem as one line. */
export function loadRun(dir) {
  const P = readJson(need(join(dir, 'prepared.json'), 'Run prepare.mjs first.'));
  const A = readJson(need(join(dir, 'areas.json'), 'Write areas.json first; guide/areas.md has the shape.'));
  const errors = [];
  if (!Array.isArray(A.bets) || !Array.isArray(A.areas) || !A.areas.length) fail('areas.json needs "bets" and "areas" lists; guide/areas.md has the shape.');
  const bets = new Set();
  for (const b of A.bets) {
    if (!b.id || !b.name) errors.push(`areas.json: every bet needs an id and a name (${JSON.stringify(b).slice(0, 60)})`);
    else if (RESERVED[b.id] || bets.has(b.id)) errors.push(`areas.json: bet id "${b.id}" is reserved or used twice`);
    bets.add(b.id);
  }
  const areas = new Map();
  const wrong = strategyCheck(dir);
  for (const a of A.areas) {
    if (!a.id || !a.name) errors.push(`areas.json: every area needs an id and a name (${JSON.stringify(a).slice(0, 60)})`);
    areas.set(a.id, new Map([...(a.pieces || []).map((p) => [p.id, bets.has(p.bet) ? p.bet : null]), ['OTHER', null]]));
    for (const p of a.pieces || []) if (p.bet && !bets.has(p.bet) && !(bets.size && ['OUTSIDE', 'MIXED'].includes(p.bet))) errors.push(`areas.json: piece ${a.id}.${p.id} names bet "${p.bet}", which is not in the bets list`);
      else if (bets.size && !p.bet && !existsSync(join(dir, 'overrides.tsv'))) errors.push(`areas.json: piece ${a.id}.${p.id} "${p.name}" is not placed. Give it the "bet" it serves, or OUTSIDE or MIXED (guide/areas.md)`);
      else if (p.bet && p.bet !== 'MIXED' && !p.from && !p.because) errors.push(`areas.json: piece ${a.id}.${p.id} goes to ${p.bet}, so it needs "from": the strategy's words that put it there, or "founder" when the founder said so. When you judged it yourself, say why in "because"`);
      else if (p.bet && p.from && p.from !== 'founder') errors.push(...wrong(p.from).map((e) => `areas.json: piece ${a.id}.${p.id}, "from": ${e}`));
  }
  // Moves and rebuilds settled as a whole: a row names the job, and the job says what kind of work it was.
  const jobs = new Map();
  for (const j of A.jobs || []) {
    const id = String(j?.id || '').toLowerCase(), at = `areas.json: job "${j?.name || j?.id || JSON.stringify(j)}"`;
    if (!/^[a-z][a-z0-9_-]*$/.test(id) || !j.name || !j.rows || !j.because) errors.push(`${at} needs an "id" in short capitals, a "name", what "rows" belong to it, and "because"`);
    else if (id in LABEL_KINDS || jobs.has(id)) errors.push(`${at}: id "${j.id}" is a kind of work or used twice`);
    if (!['new', 'keep', 'invest'].includes(j?.kind)) errors.push(`${at}: kind "${j?.kind}" must be new, keep or invest`);
    if (id) jobs.set(id, j);
  }
  const counted = Object.values(P.prs).filter((p) => p.period >= 0 && p.owner && !p.rollup);
  const want = new Set(counted.map((p) => p.key));
  const read = (sub, errs) => {
    const labels = new Map();
    const ldir = join(dir, sub);
    for (const f of existsSync(ldir) ? readdirSync(ldir).filter((x) => x.endsWith('.tsv')).sort() : []) {
      readFileSync(join(ldir, f), 'utf8').split('\n').forEach((line, i) => {
        const c = line.split(/\t|\s*\|\s*/).map((x) => x.trim());
        if (!line.trim() || line.startsWith('```') || !/^[\d-]+$/.test(c[0])) return;
        const at = `${sub}/${f} line ${i + 1}`;
        const [key, area, bet, said, piece] = [c[0], (c[1] || '').toUpperCase(), (c[2] || '').toUpperCase(), (c[3] || '').toLowerCase(), (c[4] || '').toUpperCase()];
        const job = jobs.has(said) ? said : null, kind = job ? jobs.get(job).kind : said;
        if (!want.has(key)) return errs.push(`${at}: ${key} is not a pull request in this run`);
        if (labels.has(key)) return errs.push(`${at}: ${key} is labelled twice`);
        if (!areas.has(area)) return errs.push(`${at}: area "${c[1]}" is not in areas.json`);
        if (bet !== 'NONE' && !bets.has(bet)) return errs.push(`${at}: bet "${c[2]}" is not in areas.json (use NONE when no bet fits)`);
        if (!(kind in LABEL_KINDS)) return errs.push(`${at}: kind "${c[3]}" must be new, fix, keep or invest${jobs.size ? ', or the id of a job in areas.json' : ''}`);
        if (!areas.get(area).has(piece)) return errs.push(`${at}: piece "${c[4]}" is not a piece of ${area} (use OTHER when none fits)`);
        const half = kind === 'new' && !(job && c[5] === '-') ? (c[5] || '').toLowerCase() : ''; // a job settled again as new work has no part on its rows yet
        if (half && !['use', 'base'].includes(half)) return errs.push(`${at}: part "${c[5]}" must be USE or BASE`);
        // A piece that areas.json ties to a bet counts toward it; the labeller's bet decides only for the other pieces.
        labels.set(key, { area, bet: areas.get(area).get(piece) || (bet === 'NONE' ? null : bet), kind, piece, half, job });
      });
    }
    return labels;
  };
  const labels = read('labels', errors);
  const bdir = join(dir, 'batches');
  for (const f of existsSync(bdir) ? readdirSync(bdir).sort() : []) {
    const keys = readFileSync(join(bdir, f), 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t')[0]);
    const missing = keys.filter((k) => !labels.has(k));
    if (missing.length) errors.push(`batches/${f}: ${missing.length} of ${keys.length} rows have no valid label in labels/${f} (${missing.slice(0, 6).join(', ')}${missing.length > 6 ? ', …' : ''})`);
  }
  for (const [id, j] of jobs) if (labels.size && ![...labels.values()].some((l) => l.job === id)) errors.push(`areas.json: no pull request was labelled ${j.id}, so "${j.name}" was not counted as you settled it. Write ${j.id} as the KIND of its rows in labels/, or take the job out`);
  // A second, independent pass over some of the files, when there is one: how often two labellers agree.
  const second = read('labels2', []);
  return { P, A, labels, second, errors, counted, jobs };
}

export function failAll(errors, what) {
  for (const e of errors.slice(0, 30)) console.log(`ERROR: ${e}`);
  if (errors.length > 30) console.log(`… and ${errors.length - 30} more.`);
  console.log(`ERROR: ${errors.length} problem${errors.length === 1 ? '' : 's'} in ${what}. Fix them and run this again.`);
  process.exit(1);
}
