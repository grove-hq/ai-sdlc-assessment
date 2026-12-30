// The stages at the top of the report: what each one measures, and how it scores. numbers.mjs measures, and page.mjs scores for the company's stage.
// Every stage is measured over the whole window and over each of its three periods, by the same rule. Team totals only.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addDays, diffDays, nice, kindShares, RECENT_DAYS } from './lib.mjs';
import { firstOf, spent, stagesOf, usualOffset, wholeOf, workHours } from './waits.mjs';

/** The stages in the order work passes through them. New work belongs to Strategy, because it says what the time went on. Planning and Delivery hold the rest. `reads` is a stage that reads the quality of the work and never holds back how much gets through. */
export const LINE = [
  { id: 'ready', name: 'New work', short: 'New work', group: 'Strategy', asks: 'How much builder time goes on new work?', matters: 'New work is what moves the product forward. Too little and the next thing you planned waits. Too much and nobody is looking after what you already have.' },
  { id: 'plan', name: 'Plan quality', short: 'Plans', group: 'Planning', reads: true, asks: 'How much new work starts from a clear plan?', matters: 'Without a clear plan, the builder or the agent has to guess. You see what they guessed once it\u2019s built, when it costs the most to change.' },
  { id: 'stock', name: 'Plans ready to build', short: 'Ready plans', group: 'Planning', asks: 'Is there enough planned work to start next?', matters: 'When a build ends, someone should have a finished plan to pick up. With too few they wait, or start on something nobody planned.' },
  { id: 'par', name: 'Pull requests in a day', short: 'Pull requests', group: 'Delivery', matters: 'One builder can have several agents building at once. The more that moves each day, the more ships, as long as reviews keep up.', asks: 'How much does each builder move in a day?' },
  { id: 'build', name: 'Build speed', short: 'Build', group: 'Delivery', matters: 'The longer a build runs, the more the product changes underneath it, and the later anyone can check it.', asks: 'How long does a build take?' },
  { id: 'test', name: 'Test quality', short: 'Tests', group: 'Delivery', reads: true, matters: 'Every fix takes time from new work, and a customer may have met the problem first.', asks: 'Does new work hold up once it ships?' },
  { id: 'review', name: 'Review speed', short: 'Review', group: 'Delivery', matters: 'Finished work helps nobody until it merges, and every pull request goes through this wait.', asks: 'How long does finished work wait?' },
  { id: 'out', name: 'Output', short: 'Output', group: '', matters: 'This is what every stage before it adds up to: finished work, merged into the product.', asks: 'How much gets merged?' },
];
/** New work under this many changed lines in all is a small change, and needs no written plan. Google's reviewers' guide calls 100 lines a reasonable size for one small change. */
export const PLAN_LINES = 100;
/** Fewer than these and a figure says nothing steady, so the stage has no score. */
export const LEAST = { days: 15, read: 15, built: 20, plans: 20, asked: 10, back: 50, reviewed: 20, some: 10, area: 20, weeks: 3 };
/** When 3 in 4 pull requests are ready within this many hours of their first commit, the building came before it and none of it was seen. */
const UNSEEN = 1 / 6;
/** A fix has to change this many lines of the work it fixes for that work to count as having come back. */
const FIXED_LINES = 5;
const TEST = /(\.(test|spec)\.)|(^|\/)(__tests__|tests?|e2e)\//i;
/** The sizes a pull request is sorted into, in changed lines: what it is called, over, and up to. */
export const SIZES = [['Up to 100 lines', -1, 100], ['101 to 400', 100, 400], ['401 to 1,000', 400, 1000], ['Over 1,000', 1000, Infinity]];
/** Files that are not the product itself: a page of notes or a picture does not come back for a fix. */
const NOT_CODE = /(\.(md|mdx|txt|rst|json|ya?ml|toml|lock|svg|png|jpe?g|gif|ico|csv|snap)$)|(\.(test|spec)\.)|(^|\/)(__tests__|tests?|e2e|docs?)\//i;

const at = (list, f) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.round(f * (s.length - 1))] : null; };
// Kept whole, so a figure is rounded once, where it is printed. Rounding it twice would turn 4.49% into 5%.
const share = (n, of) => (of ? (100 * n) / of : null);
const r1 = (v) => Math.round(v * 10) / 10;

/** plans.tsv: one line for each plan, as its id, the day it was written, and how many questions people raised on it after its build began (blank when nobody can say),
 *  then two days for a tracker that keeps them: when the plan was marked ready to build, and when it stopped waiting for a reason no merged pull request shows, such as being paused.
 *  The day it was written is the first one it existed in the tracker, which is the most planning time it can have had. */
export function readPlans(path) {
  if (!existsSync(path)) return { plans: [], bad: [] };
  const plans = [], bad = [];
  readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
    if (!line.trim() || line.startsWith('#')) return;
    const [id, written, asked, ready, left] = line.split('\t').map((x) => (x || '').trim());
    if (!id || !/^\d{4}-\d\d-\d\d$/.test(written || '')) return bad.push(`plans.tsv line ${i + 1}: needs a plan's id, a tab, then the day it was written as YYYY-MM-DD`);
    if (asked && !/^\d+$/.test(asked)) return bad.push(`plans.tsv line ${i + 1}: the third column is a whole number of questions, or blank`);
    for (const [d, n] of [[ready, 'fourth'], [left, 'fifth']]) if (d && !/^\d{4}-\d\d-\d\d$/.test(d)) return bad.push(`plans.tsv line ${i + 1}: the ${n} column is a day as YYYY-MM-DD, or blank`);
    plans.push({ id, written, asked: asked ? +asked : null, ready: ready || null, left: left || null });
  });
  return { plans, bad };
}

/** The six questions of guide/plans.md, in the order plans-read.tsv has them: a name for each, and what a plan without it is missing. A plan is clear when it misses at most SPARE of those that apply to it.
 *  A finished pull request's description that stands in for a plan nobody could open can miss none, because it was written knowing how the work turned out. It isn't asked for a design: its pictures show the finished work. */
export const ASKED = [['why', 'Who it\u2019s for and why'], ['done', 'A result you can check'], ['limits', 'What\u2019s out of scope'], ['cases', 'Edge cases'], ['settled', 'An answer to every decision'], ['design', 'A design, where needed']];
/** The questions that don't apply to every plan, so "not needed" is an answer. */
const CAN_SKIP = ['limits', 'design'];
/** What each one means, as the page explains it: the plan has it when, and what doesn't count. The full rules are in guide/plans.md. */
export const ASKED_SAYS = {
  why: 'The plan names who the work is for and why it matters to them, such as what they can\u2019t do today.\nSaying only what will be built doesn\u2019t count.',
  done: 'The plan gives at least one result someone could check by using the product, and get a clear yes or no.\n\u201cWorks well\u201d doesn\u2019t count.',
  limits: 'The plan names at least one thing this work won\u2019t do, or leaves as it is on purpose.\nSmall, exact changes don\u2019t need this.',
  cases: 'The plan says what should happen in at least one case off the usual path, such as an error, nothing to show or no permission.\nNaming a risk without saying what should happen doesn\u2019t count.',
  settled: 'The plan leaves no choice open that would change what people get.\n\u201cTo decide\u201d or an unanswered question counts as missing, unless the plan says it can wait.',
  design: 'The plan shows or links to a design when a screen could be built more than one way. A mockup from any tool counts, and so does a sketch.\nBackend work and small changes to a screen don\u2019t need one.',
};
export const SPARE = 1;
/** How a decision record's part of a file starts. It can earn the last four answers. Who the work is for, and what they get, have to come from the plan. */
export const RECORD = 'Decision record: ';
const withoutRecords = (s) => s.split(`\n=== ${RECORD}`)[0]; // records come last in a file
/** What the page calls one thing that was planned and built, in words a reader can check. */
export const PROJECT = 'A project is all the pull requests that share one plan, ticket, issue or branch. It can be a single pull request.';
const plain = (s) => s.toLowerCase().replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`\\]/g, '').replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
/**
 * What the agent made of the plans: plans-sample.json from plans.mjs, with each piece's answers from plans-read.tsv. Every yes has to be words that are in the text, or it is reported.
 * Only yes and no go any further. The words themselves stay in the run folder. Null when nobody has read them yet.
 */
export function readClear(dir, end) {
  const at = (f) => join(dir, f), bad = [];
  if (!existsSync(at('plans-sample.json'))) return { items: null, bad };
  const S = JSON.parse(readFileSync(at('plans-sample.json'), 'utf8')), said = new Map(), texts = existsSync(at('plans-to-read'));
  if (S.end !== end) return { items: null, bad, old: true };
  if (existsSync(at('plans-read.tsv'))) readFileSync(at('plans-read.tsv'), 'utf8').split('\n').forEach((line, i) => {
    const c = line.split('\t').map((x) => x.trim()), n = parseInt(c[0], 10);
    if (!line.trim() || line.startsWith('#') || c[0] === 'file') return;
    if (!n || c.length !== ASKED.length + 1 || c.some((x) => !x)) return bad.push(`plans-read.tsv line ${i + 1}: needs the file's number and six answers, with a tab between each`);
    const file = at(join('plans-to-read', `${String(n).padStart(3, '0')}.md`)), whole = texts && existsSync(file) ? readFileSync(file, 'utf8') : null, text = whole === null ? null : plain(whole), plan = whole === null ? null : plain(withoutRecords(whole));
    // True for a yes, false for a no, and null when the question doesn't apply to this plan.
    const yes = c.slice(1).map((x, j) => (/^not needed\.?$/i.test(x) && CAN_SKIP.includes(ASKED[j][0]) ? null : !/^no(t needed)?\.?$/i.test(x) && !/^(open|missing):/i.test(x)));
    // A link to a design is often the whole answer, and plain() drops addresses, so it is looked for in the file as written too.
    const raw = whole?.replace(/\s+/g, ' ').toLowerCase(), has = (x) => text.includes(plain(x).replace(/^"|"$/g, '')) || raw.includes(x.replace(/\s+/g, ' ').toLowerCase());
    // Saying a design is missing takes the words that leave the screen open, so no plan is marked down for a screen it doesn't have.
    const lacks = c[ASKED.length], screen = lacks.match(/^missing:\s*(.+)$/i)?.[1];
    if (yes[ASKED.length - 1] === false && !screen) bad.push(`plans-read.tsv line ${i + 1}: a missing design needs "missing: " and the words that describe the screen. Write not needed when there are none`);
    else if (screen && text !== null && !has(screen)) bad.push(`plans-read.tsv line ${i + 1}: the words after "missing:" are not in ${String(n).padStart(3, '0')}.md. Copy them exactly`);
    c.slice(1).forEach((x, j) => { if (yes[j] && text !== null && !has(x)) bad.push(`plans-read.tsv line ${i + 1}: the words for "${ASKED[j][0]}" are not in ${String(n).padStart(3, '0')}.md. Copy them exactly, or write no`);
      else if (yes[j] && j < 2 && plan !== null && !plan.includes(plain(x).replace(/^"|"$/g, ''))) bad.push(`plans-read.tsv line ${i + 1}: the words for "${ASKED[j][0]}" come from a decision record. Copy them from the plan, or write no`); });
    said.set(n, yes);
  });
  // Work whose plan nobody could open says nothing about the team, so it is neither for nor against.
  const items = S.items.filter((x) => !x.shut), shut = S.items.length - items.length;
  const left = items.filter((x) => x.from !== 'none' && !said.has(x.n)).length;
  if (left) { if (said.size) bad.push(`plans-read.tsv: ${left} of the files in plans-to-read have no line. Every file needs one`); return { items: null, bad, left }; }
  return { shut, items: items.map((x) => { const named = x.from === 'named', yes = x.from === 'none' ? null : said.get(x.n).map((y, j) => (named && ASKED[j][0] === 'design' ? null : y)); return { ...x, yes, clear: !!yes && yes.filter((y) => y === false).length <= (named ? 0 : SPARE) }; }), big: S.big, small: S.small, bad };
}

/** New work in two parts, as shares of its builder time: what customers can use, and what it stands on. Null unless nearly all of it was sorted. */
export function halvesOf(rows) {
  const l = rows.filter((r) => r.kind === 'new'), days = (f) => l.filter(f).reduce((s, r) => s + r.days, 0), all = days(() => true), use = days((r) => r.half === 'use'), base = days((r) => r.half === 'base');
  if (!all || use + base < 0.9 * all) return null;
  const v = Math.round((100 * use) / (use + base)); return [v, 100 - v];
}

/** From first commit to ready for review, nights and weekends included, with time as a draft counted as building. */
function buildHours(x, mergedAt, first) {
  const merged = Date.parse(mergedAt), opened = Date.parse(x.opened);
  const seen = x.reviews.map(([, t]) => Date.parse(t)).filter((t) => t <= merged).sort((a, b) => a - b)[0] ?? merged;
  const readied = x.events.filter(([k, t]) => k === 'ready' && Date.parse(t) <= seen).map(([, t]) => Date.parse(t));
  const ready = Math.max(opened, ...readied);
  return { from: Math.min(first ?? opened, ready), ready, hours: spent(Math.min(first ?? opened, ready), ready) };
}

/**
 * rows: the report's pull requests (key, period, kind, col, fix, merged, planned). contrib: [key, builder, day, share of it].
 * raw: key -> the downloaded pull request. all: every downloaded pull request, for the first commit on a plan. R and W: reviews.json and what waits.mjs made of it.
 */
/** repairs.tsv: one line for each fix an agent read, as the new pull request, the later one, and yes or no: did the second repair something the first shipped? What was wrong can follow, for anyone checking. */
export function readRepairs(path) {
  return !existsSync(path) ? new Map() : new Map(readFileSync(path, 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => { const [a, b, says] = l.split('\t').map((x) => (x || '').trim()); return [`${a}|${b}`, /^y/i.test(says)]; }));
}

/** New work Test quality can judge: it changed code, and merged long enough before the end to have come back. */
export const isJudged = (r, raw, end) => r.kind === 'new' && (raw?.files || []).some(([f]) => !NOT_CODE.test(f)) && r.merged <= addDays(end, -RECENT_DAYS);
/** sized: how many of a list count at the first report's size, in a later report. Fixes are held to that, so splitting new work can't make it look like less of it came back. */
export function measure({ sized = null, rows, contrib, raw, all, R, W, rework, repairs = new Map(), plans, clear = null, periods, start, end, betIds, shipped, weeks, lookback }) {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  // Plans: when each one's build began, from the first commit on a pull request that names it.
  // A commit that several pull requests list, as stacked branches do, belongs to the smallest one that holds it. Merges are nobody's.
  const holder = new Map();
  for (const [, p] of all) for (const c of p.commits) { const had = holder.get(c[0]); if (!had || (p.commits.length - had.commits.length || p.commitCount - had.commitCount || p.mergedAt.localeCompare(had.mergedAt)) < 0) holder.set(c[0], p); }
  const ownOf = (p) => { const own = p.commits.filter((c) => holder.get(c[0]) === p && !/^Merge (branch|pull request|remote-tracking)/.test(c[1])); return own.length ? own : p.commits; };
  const dayOf = (p) => { const d = ownOf(p).flatMap((c) => c[2].slice(0, 1).map((a) => a[3])).sort()[0]; return (d || p.mergedAt).slice(0, 10); };
  const linked = new Map(), begun = new Map();
  if (plans.length) {
    const find = new RegExp(`(?<![\\w-])(${plans.map((p) => p.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?!\\w)`, 'i'), id = new Map(plans.map((p) => [p.id.toLowerCase(), p.id]));
    // One plan for each pull request: the one its title or branch names, or else the first in its description.
    for (const [key, p] of all) { const m = `${p.title}\n${p.head}\n${p.body || ''}`.match(find); if (!m) continue; const pid = id.get(m[0].toLowerCase()), d = dayOf(p); linked.set(key, pid); if (!begun.has(pid) || d < begun.get(pid)) begun.set(pid, d); }
  }
  const started = plans.filter((p) => begun.has(p.id)).map((p) => ({ ...p, began: begun.get(p.id) }));

  // Each builder's days: what kinds of work were in them and how many pull requests they worked on.
  const days = new Map();
  for (const [key, who, day, part] of contrib) { const r = byKey.get(key); if (!r) continue; const id = `${who}|${day}`, d = days.get(id) || days.set(id, { day, fresh: 0, all: 0, prs: new Set(), kinds: {} }).get(id); d.all += part; d.kinds[r.kind] = (d.kinds[r.kind] || 0) + part; if (r.kind === 'new') d.fresh += part; d.prs.add(key); }
  const worked = [...days.values()], daysOn = new Map();
  // Where agents ship a lot on their own, the days they worked on their own pull requests count too, or a team that has many of them going would look slow.
  const solo = rows.filter((r) => r.byAgent && raw.get(r.key)).flatMap((r) => [...new Set(ownOf(raw.get(r.key)).map((c) => c[2][0]?.[3]?.slice(0, 10)).filter(Boolean))]);
  const moved = (wd, on) => wd.reduce((s, x) => s + x.prs.size, 0) + solo.filter(on).length;
  for (const [key, , day] of contrib) (daysOn.get(key) || daysOn.set(key, new Set()).get(key)).add(day);

  // New work that came back: a later fix changed lines it had written less than `lookback` days before.
  const back = new Set(), touched = new Set(), pairs = [], soonest = new Map(); // soonest: key -> days from merging to its first fix
  if (rework) for (const r of rows) if (r.fix || /^revert\b/i.test(r.title || '')) for (const [from, lines] of rework[r.key]?.[4] || []) {
    const x = lines >= FIXED_LINES && byKey.get(from);
    if (!x) continue;
    pairs.push([from, r.key]); touched.add(from);
    if (repairs.get(`${from}|${r.key}`) === false) continue;
    back.add(from); soonest.set(from, Math.min(soonest.get(from) ?? Infinity, diffDays(x.merged, r.merged)));
  }
  const lastJudged = addDays(end, -lookback); // later work has not had the full time to come back
  const fresh = rework ? rows.filter((r) => r.kind === 'new' && (raw.get(r.key)?.files || []).some(([f]) => !NOT_CODE.test(f))) : [], judged = fresh.filter((r) => r.merged <= lastJudged);

  // The clock most of the team's commits were made on, which working hours go by.
  const clock = usualOffset(rows.map((r) => r.key), new Map(rows.map((r) => [r.key, (raw.get(r.key)?.commits || []).flatMap((c) => c[2].map((a) => a[3]))])));
  const timed = R ? rows.filter((r) => R.prs[r.key] && raw.get(r.key)).map((r) => { const p = raw.get(r.key), dates = ownOf(p).flatMap((c) => c[2].slice(0, 1).map((a) => Date.parse(a[3])));
    const { from, ready, hours: build } = buildHours(R.prs[r.key], p.mergedAt, dates.length ? Math.min(...dates) : null);
    return { r, from, ready, build, buildWork: workHours(from, ready, clock), once: dates.filter((t) => t <= ready).length <= 1, wait: stagesOf(R.prs[r.key], p.mergedAt, clock, p.commits.flatMap((c) => (c[2] || []).slice(0, 1).map((a) => Date.parse(a[3]))).filter(Boolean)), who: firstOf(R.prs[r.key], p.mergedAt), ...wholeOf(R.prs[r.key], p.mergedAt) }; }) : [];

  // When each pull request became ready, by that clock.
  const readyAt = (t) => { const d = new Date(t + clock * 6e4), day = d.getUTCDay(), h = d.getUTCHours(); return day === 0 || day === 6 || (day === 5 && h >= 15) ? 2 : h >= 15 ? 1 : 0; };
  // The most pull requests a builder had between first commit and ready at the same moment of a day. Only those they committed to that day count.
  const spans = new Map(timed.map((x) => [x.r.key, [x.from, x.ready]]));
  const atOnce = (d) => {
    const a = Date.parse(d.day) - clock * 6e4, b = a + 864e5, ends = [...d.prs].flatMap((k) => { const s = spans.get(k); return s && s[0] < b && s[1] >= a ? [[Math.max(a, s[0]), 1], [Math.min(b, s[1]) + 6e4, -1]] : []; }).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    let n = 0, most = 1; for (const [, by] of ends) { n += by; most = Math.max(most, n); } return most;
  };
  // The steps from first commit to merged, by how the team reviews. Each pull request's steps add up to its whole time.
  const byAiFirst = timed.some((x) => x.wait?.fix > 0), STEPS_OF = { people: ['build', ...(byAiFirst ? ['fix'] : []), 'review', 'approve', 'merge'], ai: ['build', 'ai', 'after'], none: ['build', 'whole'] };
  const stepsIn = { people: (x) => [x.build, ...(byAiFirst ? [x.wait.fix] : []), x.wait.review, x.wait.approve, x.wait.merge], ai: (x) => [x.build, x.ai ?? 0, x.whole - (x.ai ?? 0)], none: (x) => [x.build, x.whole] }, addUp = (l) => l.reduce((a, b) => a + b, 0);
  const wayIn = (list, how) => { const l = list.filter((x) => how !== 'people' || x.wait).map(stepsIn[how]), all = addUp(l.map(addUp)); return l.length < LEAST.reviewed || !all ? null : { n: l.length, through: r1(at(l.map(addUp), 0.75)), half: r1(at(l.map(addUp), 0.5)), hours: STEPS_OF[how].map((k, i) => Math.round((100 * addUp(l.map((s) => s[i]))) / all)), slow: STEPS_OF[how].map((k, i) => at((how === 'ai' && k === 'ai' ? list.filter((x) => x.ai != null).map((x) => x.ai) : l.map((s) => s[i])), 0.75)) }; };
  // The same by week: as tall as 3 in 4 took from first commit to merged, split by each step's share of that week's hours.
  const wayWeeks = (how, wk) => { const l = timed.filter((x) => (how !== 'people' || x.wait) && x.r.merged >= wk && x.r.merged <= addDays(wk, 6)).map(stepsIn[how]), all = addUp(l.map(addUp)), top = at(l.map(addUp), 0.75); return l.length < 5 || !all ? null : STEPS_OF[how].map((k, i) => r1((top * addUp(l.map((s) => s[i]))) / all)); };
  // What sits behind each score, one step further in. Each is left out when too few would be counted to say anything steady.
  const parts = (list, cuts) => cuts.map((f) => Math.round((100 * list.filter(f).length) / list.length));
  const bySize = (list, of) => SIZES.map(([, lo, hi]) => { const l = list.filter((x) => x.r.lines > lo && x.r.lines <= hi).map(of); return l.length < LEAST.some ? null : r1(at(l, 0.75)); });
  const behind = ({ list, wd, T, V, J, PL }) => {
    const REST = ['lights', 'invest', 'rework'], sumOf = (k) => list.filter((r) => r.kind === k).reduce((s, r) => s + r.days, 0), timeAll = list.reduce((s, r) => s + r.days, 0), offAll = REST.reduce((s, k) => s + sumOf(k), 0), came = J.filter((r) => back.has(r.key)).map((r) => soonest.get(r.key)), gaps = PL.map((p) => Math.max(0, diffDays(p.written, p.began)));
    const ai = V.map((x) => x.wait.ai).filter((v) => v != null), wait = V.reduce((s, x) => s + x.wait.work.review, 0), areas = [...new Set(J.map((r) => r.area))].map((id) => { const l = J.filter((r) => r.area === id); const k = l.filter((r) => back.has(r.key)).length; return [id, l.length, Math.round((100 * k) / l.length), k]; }).filter(([, n]) => n >= LEAST.area).sort((a, b) => b[2] - a[2] || b[1] - a[1]);
    const newWork = fresh.filter((r) => list.includes(r));
    // Who reviewed first, over every pull request that merged, approved by someone else or not.
    const seen = T.map((x) => x.who), reviewedBy = seen.filter((w) => w.person != null), of = (l, f) => Math.round((100 * l.filter(f).length) / (l.length || 1));
    // All the hours from first commit to merged, added up, and what share of them each step took.
    const steps = ['build', 'fix', 'review', 'approve', 'merge'].map((k) => V.reduce((t, x) => t + (k === 'build' ? x.build : x.wait[k]), 0)), hoursAll = steps.reduce((a, b) => a + b, 0);
    const backBy = SIZES.map(([, lo, hi]) => { const l = J.filter((r) => r.lines > lo && r.lines <= hi); return l.length < LEAST.area ? null : Math.round((100 * l.filter((r) => back.has(r.key)).length) / l.length); });
    // The same new work either side of 400 lines, by everything size could change, and fixes counted line for line too, since a bigger one has more to fix.
    const each = new Map(T.map((x) => [x.r.key, x])), sideOf = (l) => { const t = l.map((r) => each.get(r.key)).filter(Boolean), w = t.filter((x) => x.wait), k = l.filter((r) => back.has(r.key)).length, lines = l.reduce((s, r) => s + r.lines, 0);
      return { n: l.length, fixed: k, share: Math.round((100 * k) / l.length), per: lines ? r1((1e4 * k) / lines) : null, sent: w.length >= LEAST.area ? Math.round((100 * w.filter((x) => x.who.changes).length) / w.length) : null, build: t.length >= LEAST.area ? at(t.map((x) => x.build), 0.75) : null, wait: w.length >= LEAST.area ? at(w.map((x) => x.wait.work.review), 0.75) : null }; };
    const sides = [J.filter((r) => r.lines <= 400), J.filter((r) => r.lines > 400)], split = sides.every((l) => l.length >= LEAST.back) ? sides.map(sideOf) : null;
    // Where the biggest new work is, by piece of the product.
    const bigAt = [...new Set(newWork.map((r) => `${r.area}.${r.piece}`))].map((id) => { const l = newWork.filter((r) => `${r.area}.${r.piece}` === id); return [id, l.filter((r) => r.lines > 1000).length, l.length]; }).filter(([, k]) => k >= 3).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 5);
    const half = [(r) => r.lines <= 400, (r) => r.lines > 400].map((f) => { const l = J.filter(f); return l.length < LEAST.back ? null : Math.round((100 * l.filter((r) => back.has(r.key)).length) / l.length); });
    const asks = PL.filter((p) => p.asked != null).map((p) => p.asked);
    return {
      ready: wd.length >= LEAST.days && offAll ? { kinds: ((S) => [['new', S.new], ...REST.map((k) => [k, S[k]]).sort((a, b) => b[1] - a[1])])(kindShares(list.map((r) => [r.kind, r.days]))), halves: halvesOf(list) } : null,
      plan: PL.length >= LEAST.plans ? { n: PL.length, ahead: parts(gaps, [(d) => d <= 1, (d) => d > 1 && d <= 7, (d) => d > 7 && d <= 30, (d) => d > 30]), asks: asks.length >= LEAST.plans ? { n: asks.length, split: parts(asks, [(n) => n === 0, (n) => n > 0 && n <= 2, (n) => n > 2 && n <= 5, (n) => n > 5]) } : null } : null,
      par: wd.length >= LEAST.days ? { days: wd.length, once: spans.size ? parts(wd.map(atOnce), [(n) => n <= 1, (n) => n === 2, (n) => n > 2 && n <= 4, (n) => n > 4]) : null, took: parts(list.map((r) => daysOn.get(r.key)?.size || 1), [(n) => n === 1, (n) => n === 2, (n) => n > 2 && n <= 5, (n) => n > 5]), on: parts(wd.map((x) => x.prs.size), [(n) => n < 2, (n) => n >= 2 && n < 4, (n) => n >= 4 && n < 7, (n) => n >= 7]), spread: parts(wd.map((x) => x.prs.size), [(n) => n <= 2, (n) => n > 2 && n <= 4, (n) => n > 4 && n <= 7, (n) => n > 7]) } : null,
      build: T.length >= LEAST.built ? { n: T.length, once: Math.round((100 * T.filter((x) => x.once).length) / T.length), kinds: ['new', 'invest', 'lights', 'rework'].map((k) => { const l = T.filter((x) => x.r.kind === k).map((x) => x.build); return [k, l.length < LEAST.area ? null : r1(at(l, 0.75))]; }).filter(([, v]) => v != null), took: parts(T.map((x) => x.build), [(h) => h < 1, (h) => h >= 1 && h < 4, (h) => h >= 4 && h < 24, (h) => h >= 24]), size: bySize(T, (x) => x.build), sizes: parts(T.map((x) => x.r.lines), SIZES.map(([, lo, hi]) => (n) => n > lo && n <= hi)), median: Math.round(at(T.map((x) => x.r.lines), 0.5)) } : null,
      test: J.length >= LEAST.back ? { n: J.length, came: came.length, read: repairs.size > 0, touched: J.filter((r) => touched.has(r.key)).length, soon: came.length >= LEAST.some ? parts(came, [(d) => d <= 1, (d) => d > 1 && d <= 7, (d) => d > 7]) : null, areas: areas.length > 2 ? areas : null, size: backBy.filter((v) => v != null).length > 1 ? backBy : null, half, split, bigAt, tested: newWork.length >= LEAST.back ? Math.round((100 * newWork.filter((r) => raw.get(r.key).files.some(([f]) => TEST.test(f))).length) / newWork.length) : null } : null,
      // Who looks at the work before it merges, and the way from first commit to merged for each way of reviewing.
      seen: seen.length >= LEAST.reviewed ? ((ai, person) => ({ n: seen.length, ai: of(seen, ai), person: of(seen, person), who: [of(seen, (w) => ai(w) && person(w)), of(seen, (w) => !ai(w) && person(w)), of(seen, (w) => ai(w) && !person(w)), of(seen, (w) => !ai(w) && !person(w))], when: [0, 1, 2].map((k) => { const l = T.filter((x) => readyAt(x.ready) === k).map((x) => x.whole); return l.length < LEAST.area ? null : r1(at(l, 0.75)); }), size: bySize(T, (x) => x.whole), found: seen.some((w) => w.clean != null) ? ((a, b) => [a, b, 100 - a - b])(of(seen, (w) => w.ai != null), of(seen, (w) => w.ai == null && w.clean)) : null, way: { people: wayIn(T, 'people'), ai: wayIn(T, 'ai'), none: wayIn(T, 'none') } }))((w) => w.ai != null || !!w.clean, (w) => w.person != null) : null,
      review: V.length >= LEAST.reviewed && wait ? { n: V.length, unasked: Math.round((100 * V.reduce((s, x) => s + x.wait.work.unasked, 0)) / wait), size: bySize(V, (x) => x.wait.work.review), slow: at(V.map((x) => x.wait.work.review), 0.75), off: ((all, on) => (all ? Math.round((100 * (all - on)) / all) : 0))(V.reduce((s, x) => s + x.wait.review + x.wait.approve + x.wait.merge, 0), V.reduce((s, x) => s + x.wait.work.review + x.wait.work.approve + x.wait.work.merge, 0)), ai: ai.length >= LEAST.reviewed ? { share: Math.round((100 * ai.length) / V.length), n: ai.length, slow: Math.round(at(ai, 0.75) * 100) / 100 } : null, through: r1(at(V.map((x) => x.build + x.wait.fix + x.wait.review + x.wait.approve + x.wait.merge), 0.75)), half: r1(at(V.map((x) => x.build + x.wait.fix + x.wait.review + x.wait.approve + x.wait.merge), 0.5)),
        all: seen.length, both: seen.filter((w) => w.ai != null && w.person != null).length, first: ((l) => (l.length < LEAST.reviewed ? null : [of(l, (w) => w.first === 'ai'), 100 - of(l, (w) => w.first === 'ai')]))(seen.filter((w) => w.ai != null && w.person != null)),
        // What the AI review came to: something to say, nothing to say, or no review. Known only where the comments were read.
        found: seen.some((w) => w.clean != null) ? ((a, b) => [a, b, 100 - a - b])(of(seen, (w) => w.ai != null), of(seen, (w) => w.ai == null && w.clean)) : null, byAi: of(seen, (w) => w.ai != null || w.clean), byPerson: of(seen, (w) => w.person != null),
        said: reviewedBy.length >= LEAST.reviewed ? [of(reviewedBy, (w) => w.said === 'APPROVED'), of(reviewedBy, (w) => w.said === 'CHANGES_REQUESTED'), of(reviewedBy, (w) => w.said !== 'APPROVED' && w.said !== 'CHANGES_REQUESTED')] : null, changes: of(reviewedBy, (w) => w.changes),
        when: [0, 1, 2].map((k) => { const l = V.filter((x) => readyAt(x.wait.at) === k).map((x) => x.wait.review); return l.length < LEAST.area ? null : r1(at(l, 0.75)); }),
        hours: hoursAll ? steps.map((h) => Math.round((100 * h) / hoursAll)) : null } : null,
    };
  };
  // New work that began from a clear plan, out of the pieces that were read, or that had no plan to read.
  const readIn = (a, b, J) => {
    const l = clear.items.filter((x) => x.day.slice(0, 10) >= a && x.day.slice(0, 10) <= b), had = l.filter((x) => x.yes), good = l.filter((x) => x.clear), keys = new Set(J.map((r) => r.key));
    if (!l.length) return null;
    // How far a sample this size can be from all of it, 19 times in 20.
    const p = good.length / l.length, off = Math.round(196 * Math.sqrt((p * (1 - p) * (1 - clear.items.length / clear.big)) / l.length));
    const held = [good, l.filter((x) => !x.clear)].map((g) => { const k = g.flatMap((x) => x.prs).filter((key) => keys.has(key)), s = g.map((x) => x.lines); return { new: k.length, fixed: k.filter((key) => back.has(key)).length, lines: s.length ? Math.round(at(s, 0.5)) : 0 }; });
    return { n: l.length, good: good.length, share: share(good.length, l.length), off, of: clear.big, small: clear.small, plans: had.length, ...(clear.shut && { shut: clear.shut }), ...(had.some((x) => 'above' in x) && { above: had.filter((x) => x.above).length }), missing: ASKED.map((_, i) => had.filter((x) => x.yes[i] === false).length), asked: ASKED.map((_, i) => had.filter((x) => x.yes[i] !== null).length),
      from: [l.filter((x) => x.yes && x.from !== 'named').length, l.filter((x) => x.from === 'named').length, l.filter((x) => !x.yes && x.after).length, l.filter((x) => !x.yes && !x.after).length], held: held.every((h) => h.new >= LEAST.area) ? held : null };
  };
  const outOf = (J) => (sized && J.length ? Math.max(sized(J), J.filter((r) => back.has(r.key)).length) : J.length), backOf = (J) => share(J.filter((r) => back.has(r.key)).length, outOf(J));
  const window = (a, b, period) => {
    const mine = (r) => period == null || r.period === period, inside = (d) => d >= a && d <= b;
    const list = rows.filter(mine), wd = worked.filter((x) => inside(x.day)), time = list.reduce((s, r) => s + r.days, 0), T = timed.filter((x) => mine(x.r)), V = T.filter((x) => x.wait), J = judged.filter(mine), PL = started.filter((p) => inside(p.began));
    const count = (f) => share(list.filter(f).length, list.length);
    return {
      days: wd.length,
      perDay: wd.length ? r1(moved(wd, inside) / wd.length) : null,
      plans: PL.length, ...(clear?.items && { read: readIn(a, b, J) }),
      built: T.length, build: T.length ? at(T.map((x) => x.build), 0.75) : null,
      // The same builds in working hours. It has no score, as the levels it would be held to count every hour.
      buildWork: T.length ? at(T.map((x) => x.buildWork), 0.75) : null,
      judged: J.length, waitingOn: fresh.filter(mine).length - J.length, back: backOf(J),
      whole: T.length ? at(T.map((x) => x.whole), 0.75) : null,
      // What a person is waited on for, in working hours. `ready` is every hour.
      reviewed: V.length, waits: V.length ? Object.fromEntries(['review', 'approve', 'merge'].map((k) => [k, at(V.map((x) => x.wait.work[k]), 0.75)])) : null, ready: V.length ? at(V.map((x) => x.wait.fix + x.wait.review + x.wait.approve + x.wait.merge), 0.75) : null,
      // What the stream and what comes out of it are split into: time for the stream, pull requests for what comes out.
      time: time ? r1((100 * list.filter((r) => betIds.has(r.col)).reduce((s, r) => s + r.days, 0)) / time) : 0, prs: count((r) => betIds.has(r.col)),
      // What goes into the figures, so the page can show each sum.
      sums: { par: [moved(wd, inside), wd.length], test: [J.filter((r) => back.has(r.key)).length, Math.round(outOf(J)), repairs.size > 0, Math.round(outOf(J)) < J.length ? J.length : 0], build: [T.length], review: [V.length, T.length] },
      from: { plan: count((r) => linked.has(r.key)), ticket: count((r) => !linked.has(r.key) && r.planned) },
      behind: behind({ list, wd, T, V, J, PL }),
      fresh: time ? (100 * list.filter((r) => r.kind === 'new').reduce((s, r) => s + r.days, 0)) / time : 0, freshPrs: count((r) => r.kind === 'new'),
    };
  };
  const outIs = (x) => ({ out: x.perBuilderWeek, real: x.real, code: x.code }), all_ = { ...window(start, end, null), ...outIs(shipped.overall) };
  const p = periods.map((x, i) => ({ ...window(x.start, x.end, i), ...outIs(shipped.periods[i]) }));
  const inWeek = (wk) => (d) => d >= wk && d <= addDays(wk, 6);
  const settled = new Set(judged.map((r) => r.key));
  const queue = readyPlans({ plans, begun, started, weeks, start, end, built: all_.plans });
  if (queue) for (const [m, a, b] of [[all_, start, end], ...p.map((m, i) => [m, periods[i].start, periods[i].end])]) { const l = weeks.slice(queue.from).flatMap((wk, i) => (wk >= a && addDays(wk, 4) <= b ? [queue.waiting[i]] : [])); if (l.length >= LEAST.weeks) { const plans = r1(l.reduce((n, x) => n + x, 0) / l.length); m.stock = { plans, pace: queue.pace, weeks: r1(plans / queue.pace), since: queue.since }; } }
  const ways = Object.fromEntries(Object.keys(STEPS_OF).map((how) => [how, weeks.map((wk) => wayWeeks(how, wk))]));
  const parWeeks = weeks.map((wk) => { const l = worked.filter((x) => inWeek(wk)(x.day)); return l.length < 3 ? null : r1(moved(l, inWeek(wk)) / l.length); });
  // Read from work done at least four weeks before the end, so that all of it has had time to merge.
  const lags = contrib.flatMap(([key, , day]) => (byKey.has(key) && day <= addDays(end, -28) ? [(Date.parse(byKey.get(key).merged.slice(0, 10)) - Date.parse(day)) / 864e5] : []));
  return { all: all_, p, queue, pace: pace(parWeeks, unsettled(lags)), plans: started.length, lastJudged, unread: pairs.filter(([a, b]) => settled.has(a) && !repairs.has(`${a}|${b}`)),
    weeks: { ways, par: parWeeks,
      fresh: weeks.map((wk) => { const l = worked.filter((x) => inWeek(wk)(x.day)), all = l.reduce((s, x) => s + x.all, 0); return l.length < 3 || !all ? null : Math.round((100 * l.reduce((s, x) => s + x.fresh, 0)) / all); }),
      back: weeks.map((wk) => { const l = judged.filter((r) => inWeek(wk)(r.merged)); return l.length < LEAST.some ? null : Math.round(backOf(l)); }),
      build: weeks.map((wk) => { const l = timed.filter((x) => inWeek(wk)(x.r.merged)); return l.length < 5 ? null : r1(at(l.map((x) => x.build), 0.75)); }) } };
}

/**
 * Plans that were ready to build and not started, in weeks of work at the pace this team starts builds, for each full week since the record of ready plans begins.
 * Null when the tracker keeps no such day, or keeps it for under half of what was built since, because the rest would look like plans nobody had ready.
 */
function readyPlans({ plans, begun, started, weeks, start, end, built }) {
  const marked = plans.filter((x) => x.ready), since = marked.map((x) => x.ready).sort()[0];
  if (!since || built < LEAST.plans) return null;
  const from = weeks.findIndex((wk) => wk >= since), later = started.filter((x) => x.began >= since && x.began <= end);
  if (from < 0 || weeks.length - from < 3 || later.filter((x) => x.ready).length * 2 < later.length) return null;
  const pace = (7 * built) / (diffDays(start, end) + 1), gone = (x) => [begun.get(x.id), x.left].filter(Boolean).sort()[0] || '9999';
  const waiting = (d) => marked.filter((x) => x.ready <= d && gone(x) > d).length;
  const each = weeks.slice(from).map((wk) => [0, 1, 2, 3, 4].reduce((n, i) => n + waiting(addDays(wk, i)), 0) / 5);
  return { from, since, pace: r1(pace), waiting: each, v: each.map((n) => r1(n / pace)) };
}

/** The four steps, lowest first. */
export const STEPS = ['bad', 'near', 'good', 'great'];
export const SAYS = { bad: 'Poor', near: 'Fair', good: 'Room to grow', great: 'Exceptional' };
// A figure is judged as printed, so a label never contradicts the number beside it.
const upTo = (v, [great, good, near]) => (v <= great ? 'great' : v <= good ? 'good' : v <= near ? 'near' : 'bad'), from = (v, [great, good, near]) => (v >= great ? 'great' : v >= good ? 'good' : v >= near ? 'near' : 'bad');
export const hours = (h) => (h == null ? null : h < 1 ? 0 : Math.round(h));

/**
 * How each stage scores in one window. L: the levels for this company's stage, from benchmarks.json. on: which stages can be judged for this team at all.
 * Each stage comes back with its score, or 'none' and why it has none, how close it is to the step below, and what was seen.
 */
// New work has a range to be in, and more isn't better: over the top of it is only Fair. There is no Exceptional.
const newWork = (v, [most, least, low]) => (v > most ? { k: 'near', over: true, near: v / most } : { k: v >= least ? 'good' : v >= low ? 'near' : 'bad', near: least / Math.max(1, v) });
// Ready plans have a range too. Too few and builders run out, too many and the plans go stale. most: over it, plans start going stale. least: under it, some builders run short. low: under a day of work. stale: over it, most plans are too old to trust.
const readyStock = (v, [most, least, low, stale]) => (v > most ? { k: v > stale ? 'bad' : 'near', over: true, near: v / most } : { k: v >= least ? 'good' : v >= low ? 'near' : 'bad', near: least / Math.max(0.1, v) });
/** The stages this report shows. Ready plans are one only where the tracker keeps the day each plan was ready, so a team without that isn't marked down or told it has no score. */
export const shownStages = (line) => LINE.filter((x) => x.id !== 'stock' || line.all.stock);
export function score(m, L, on) {
  const s = {};
  const reviewIs = () => { if (!m.waits) return null; const each = Object.entries(m.waits).map(([k, v]) => [k, upTo(hours(v), L.review[k])]); return each.sort((a, b) => STEPS.indexOf(a[1]) - STEPS.indexOf(b[1]))[0]; };
  // With only AI reviewing, the whole wait from ready to merged is what gets scored, because AI's own answer comes in minutes and says nothing about when the work moves on.
  const slowest = on.way === 'ai' ? (m.built >= LEAST.reviewed ? ['whole', upTo(hours(m.whole), L.whole)] : null) : on.review && m.reviewed >= LEAST.reviewed ? reviewIs() : null;
  s.ready = m.days < LEAST.days ? { k: 'none', why: 'few' } : newWork(Math.round(m.fresh), L.fresh);
  s.plan = !m.read ? { k: 'none', why: 'unread' } : m.read.n < LEAST.read ? { k: 'none', why: 'few' } : { k: from(Math.round(m.read.share), L.plan), near: L.plan[1] / Math.max(1, m.read.share), lost: plansLost(m.read) };
  s.stock = !m.stock ? { k: 'none', why: 'none' } : readyStock(m.stock.weeks, L.stock);
  s.par = !on.merges ? { k: 'none', why: 'small' } : m.days < LEAST.days ? { k: 'none', why: 'few' } : { k: from(m.perDay, L.par), near: L.par[1] / m.perDay };
  s.build = !on.times ? { k: 'none', why: 'unread' } : m.built < LEAST.built ? { k: 'none', why: 'few' } : m.build < UNSEEN ? { k: 'none', why: 'late' } : { k: upTo(hours(m.build), L.build), near: hours(m.build) / L.build[1] };
  s.test = !on.rework ? { k: 'none', why: 'unread' } : m.waitingOn > m.judged ? { k: 'none', why: 'early' } : m.judged < LEAST.back ? { k: 'none', why: 'few' } : { k: upTo(Math.round(m.back), L.back), near: Math.round(m.back) / L.back[1] };
  // Review: scored by the step furthest behind its target, which need not be the longest one.
  s.review = !on.times ? { k: 'none', why: 'unread' } : !slowest ? { k: 'none', why: on.way === 'none' ? 'nobody' : on.review ? 'few' : 'alone' } : on.way === 'ai' ? { k: slowest[1], slow: null, way: 'ai', near: hours(m.whole) / L.whole[1] } : { k: slowest[1], slow: slowest[0], near: hours(m.waits[slowest[0]]) / L.review[slowest[0]][1] };
  s.review.way = on.way || null;
  s.out = !on.merges ? { k: 'none', why: 'small' } : { k: from(m.out, L.out), near: 0 };
  return s;
}

/** What each stage's score is read from, and its three levels. */
const READ = { plan: (m, L) => [m.read.share, L.plan, 0, 100], par: (m, L) => [m.perDay, L.par], build: (m, L) => [m.build, L.build, 1], test: (m, L) => [m.back, L.back], review: (m, L, s) => (s.review.way === 'ai' ? [m.whole, L.whole, 1] : [m.waits[s.review.slow], L.review[s.review.slow], 1]), out: (m, L) => [m.out, L.out] };
/** Figures this close to a line, as a share of the line, are said to be on it: a small change would move the label. */
const ON_LINE = 0.05;
/**
 * Where a score sits on the scale of four, from 0 (the far end of Poor) to 4 (the far end of Exceptional), always inside the score it was given.
 * most: the highest the figure can go, for a share.
 * edge: the score on the other side of the line, when the figure is right on it. v: the figure. levels: Exceptional, Room to grow and Fair. inHours: a level of 0 means under an hour.
 */
export function placeOn(k, v, levels, inHours, most) {
  const zone = STEPS.indexOf(k), [a, b, c] = levels.map((l) => (inHours ? l || 1 : l)), up = a > c, lines = [c, b, a], ends = up ? [0, c, b, a, most || 2 * a] : [2 * c, c, b, a, 0];
  const [lo, hi] = [ends[zone], ends[zone + 1]], part = hi === lo ? 0.5 : Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  const beside = [zone > 0 && [lines[zone - 1], STEPS[zone - 1]], zone < 3 && [lines[zone], STEPS[zone]]].filter(Boolean).map(([l, n]) => [Math.abs(v - l) / l, l, n === k ? STEPS[zone + 1] : n]).filter(([d]) => d <= ON_LINE).sort((x, y) => x[0] - y[0])[0];
  return { pos: Math.round(100 * (beside ? (beside[2] === STEPS[zone - 1] ? zone : zone + 1) : zone + part)) / 100, edge: beside ? SAYS[beside[2]] : null };
}
const place = (id, m, s, L) => { if (s[id].k === 'none') return {}; if (id === 'ready' || id === 'stock') return { pos: null, edge: null }; return READ[id] ? placeOn(s[id].k, ...READ[id](m, L, s)) : { pos: STEPS.indexOf(s[id].k) + 0.5, edge: null }; };

/** How the team reviews, from the whole window, so it doesn't change with the dates: 'both' AI and people, 'people' only, 'ai' only, 'none', or null for a mix the report can't score. */
export function wayOf(m, on) {
  const w = m.behind?.seen;
  if (!on.times || !w) return null;
  if (on.review) return w.ai >= 10 ? 'both' : 'people';
  return w.who[3] >= 90 ? 'none' : w.ai >= 50 && w.person < 20 ? 'ai' : null;
}

/** A plan was found and opened for under one in ten pieces of new work. One that is only named doesn't count. That says more about where the report could look than about how the team works. */
export const plansLost = (read) => !!read && read.n > 0 && read.from[0] * 10 < read.n;
/**
 * The stage with the lowest score. It always gets a card. page.mjs marks where to start by what each card would change, and falls back on this one when no card is over Low impact. When two are level it is the one furthest from the line where Room to grow starts, measured against that line, and then the earliest. With nothing Poor or Fair it is what sits closest to Fair, leaving out new work and ready plans, which are on target there. Output is the result, so it is never the place to start, and neither is Plan quality when almost no plans were found.
 */
export function startWith(s) {
  const list = LINE.filter((x) => x.id !== 'out' && s[x.id].k !== 'none' && !s[x.id].lost).map((x) => ({ id: x.id, at: STEPS.indexOf(s[x.id].k), near: s[x.id].near || 0 }));
  if (!list.length) return null;
  const low = Math.min(...list.map((x) => x.at));
  if (low === 3) return null;
  const room = list.filter((x) => x.at === 2 && !['ready', 'stock'].includes(x.id));
  if (low === 2) return !room.length ? null : { id: room.sort((a, b) => b.near - a.near)[0].id, mark: 'Next' };
  return { id: list.filter((x) => x.at === low).sort((a, b) => b.near - a.near)[0].id, mark: 'Start here' };
}

// ---- What the page says about each stage. Everything here comes from the figures above, so no two reports word the same score differently.

/** Ready plans' levels, for a run held to a benchmarks file of its own from before they were a measure. */
const STOCK = [2, 0.5, 0.2, 4];
/** The levels for one company stage, in the order Exceptional, Room to grow, Fair. */
export const levelsOf = (B, stage) => ({ fresh: B.line.ready.limits[stage], plan: B.line.plan.limits[stage], stock: B.line.stock?.limits[stage] || STOCK, par: B.line.par.limits[stage], build: B.line.build.limits[stage], back: B.line.test.limits[stage], review: B.line.review.people, whole: B.line.review.limits[stage].review, out: [B.merged.exceptional, ...B.merged.limits[stage]] });
const saysH = (h) => (hours(h) < 1 ? 'Under 1' : String(hours(h))), unitH = (h) => (hours(h) <= 1 ? 'hour' : 'hours'), saysHour = (h) => `${saysH(h)} ${unitH(h)}`;
const within = ([a, b, c], unit = '') => [`Up to ${a}${unit}`, `Up to ${b}${unit}`, `Up to ${c}${unit}`, `Over ${c}${unit}`], atLeast = ([a, b, c], unit = '') => [`${a}${unit} or more`, `${b}${unit} or more`, `${c}${unit} or more`, `Under ${c}${unit}`];
const inHours = ([a, b, c], of = '') => [a ? `Up to ${a} ${of}${a === 1 ? 'hour' : 'hours'}` : `Under 1 ${of}hour`, `Up to ${b} ${of}hours`, `Up to ${c} ${of}hours`, `Over ${c} ${of}hours`];
const WAITS = { review: ['Ready to a person\u2019s first review', 'until 3 in 4 get a person\u2019s review'], approve: ['First review to approval', 'more until 3 in 4 are approved'], merge: ['Approval to merged', 'more until 3 in 4 are merged'] };
const inside = (h) => (hours(h) < 1 ? 'in under an hour' : `within ${hours(h) === 1 ? 'an hour' : `${hours(h)} hours`}`);
const out1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');

/**
 * Everything one stage shows, in the order the page lays it out: `big` and `unit` are its figure, `ev` the measures behind the score as
 * [name, figure, what makes it a sign, whether it is one], `steps` what each of the four scores takes, best first, and `why` the line for a stage with no score.
 * `say` is the figure as a sentence.
 */
export function tell(id, m, s, L) {
  const { k, why } = s[id], none = (label, unit, says) => ({ id, k, label, big: '\u2013', unit, why: says }), has = (big, unit, ev, steps, more) => ({ id, k, label: SAYS[k], big, unit, ev: ev.filter(Boolean), steps, ...more });
  const few = (n, what) => `The report needs at least ${n} ${what} to score this.`, small = 'A figure per builder says something about a team from three builders up.';
  if (id === 'ready') {
    if (k === 'none') return none('Too few to say', 'too few days of building', few(LEAST.days, 'builder-days'));
    const v = Math.round(m.fresh);
    return has(`${v}%`, 'of builder time went on new work', [['Builder time on new work', `${v}%`]], [null, `${L.fresh[1]} to ${L.fresh[0]}%`, `${L.fresh[2]} to ${L.fresh[1] - 1}%, or over ${L.fresh[0]}%`, `Under ${L.fresh[2]}%`], { by: 'By builder time spent on new work', ...(k === 'good' && { label: 'On target' }), ...(s.ready.over && { over: true }) });
  }
  if (id === 'plan') {
    if (why === 'unread') return { ...none('Not read yet', 'nobody has read the plans', 'Ask your agent to read the plans for this report. It needs only GitHub: it finds what was written before each project and checks it against six questions.'), head: 'How to get a score' };
    if (why === 'few') return none('Too few to say', 'too little new work', few(LEAST.read, `projects of new work with ${PLAN_LINES} changed lines or more`));
    const v = Math.round(m.read.share);
    return has(`${v}%`, 'of new work started from a clear plan', [['New work that started from a clear plan', `${v}%`]], atLeast(L.plan, '%'), { by: 'By new work that started from a clear plan' });
  }
  if (id === 'stock') {
    if (k === 'none') return none('No record yet', 'no record of ready plans in these dates', 'Your tracker had not kept the day each plan was ready for long enough in these dates.');
    const [most, least, low, stale] = L.stock, v = m.stock.weeks, says = `${v} ${v === 1 ? 'week' : 'weeks'}`;
    return has(says, 'of planned work ready to start', [['Planned work ready to start', says]], [null, `${least} to ${most} weeks`, `${low} to ${r1(least - 0.1)} weeks, or over ${most}`, `Under ${low} weeks, or over ${stale}`], { by: 'By weeks of planned work ready to start', ...(k === 'good' && { label: 'On target' }), ...(s.stock.over && { over: true }) });
  }
  if (id === 'par') {
    if (k === 'none') return why === 'small' ? none('Not scored', 'too few builders', small) : none('Too few to say', 'too few days of building', few(LEAST.days, 'builder-days'));
    return has(out1(m.perDay), 'pull requests worked on in a day for each builder', [['Daily pull requests per builder', out1(m.perDay)]], atLeast(L.par), { by: 'By pull requests worked on in a day' });
  }
  if (id === 'build') {
    if (k === 'none') return why === 'unread' ? none('Not read', 'no review times', 'It needs the time each pull request was ready for review.') : why === 'late' ? none('Not seen', 'built before the first commit', '3 in 4 pull requests were ready for review within minutes of their first commit, so the time spent building them can\u2019t be seen. Opening a draft pull request at the start of the work would show it.') : none('Too few to say', 'too few pull requests', few(LEAST.built, 'pull requests'));
    return has(saysTime(m.build), `until 3 in 4 builds are ready for review`, [['First commit to ready, for 3 in 4', saysHour(m.build)]], inHours(L.build), { by: 'By first commit to ready' });
  }
  if (id === 'test') {
    if (k === 'none' && why === 'early') return none('Too soon to say', 'new work needs 3 weeks to settle', `Most new work here merged under 3 weeks ago, too recently to know what comes back.${m.judged ? ` Of the ${m.judged} pull requests that are older, ${Math.round(m.back)}% needed a fix.` : ''}`);
    if (k === 'none') return why === 'unread' ? none('Not read', 'the code was not compared', 'It needs a copy of the code.') : none('Too few to say', 'too little new work', few(LEAST.back, 'new pull requests that merged over 3 weeks ago'));
    return has(`${Math.round(m.back)}%`, 'of new work needed a fix within 3 weeks', [['New pull requests over 3 weeks old', String(m.judged)], ['Needed a fix within 3 weeks', `${Math.round(m.back)}%`]], within(L.back, '%'), { by: 'By new work that needed a fix' });
  }
  if (id === 'review') {
    if (k === 'none' && why === 'nobody') return none('No review', 'nothing reviews the work before it merges', `There is no review here to time, so there is no score.${m.whole == null ? '' : ` Work merges ${inside(m.whole)} of being ready, for 3 in 4 pull requests.`} Test quality shows whether it holds up.`);
    if (s.review.way === 'ai' && k !== 'none') return has(saysTime(m.whole), 'until 3 in 4 are merged, with only AI reviewing', [['Ready to merged, for 3 in 4', saysHour(m.whole)]], inHours(L.whole), { by: 'By ready to merged, because only AI reviews here' });
    if (k === 'none') return why === 'unread' ? none('Not read', 'no review times', 'It needs the times of each review.') : none('Not scored', 'too few reviewed by someone else', 'Too few pull requests were approved by someone other than their author.');
    const x = s.review.slow, W = m.waits;
    return has(saysWork(W[x]), WAITS[x][1], Object.keys(WAITS).map((w) => [WAITS[w][0], saysWork(W[w])]), inHours(L.review[x], 'working '), { slow: x, by: `By the step furthest behind its target: ${{ review: 'the first review', approve: 'approval', merge: 'merging' }[x]}` });
  }
  return k === 'none' ? none('Not scored', 'too few builders', small) : has(out1(m.out), 'pull requests merged per builder a week', [['Merged per builder a week', out1(m.out)]], atLeast(L.out), { by: 'By pull requests merged per builder a week' });
}

/** A wait in the words people use for it: minutes under an hour, whole hours from there. */
export const saysTime = (h) => (h * 60 < 1 ? 'No wait' : h * 60 < 1.5 ? '1 minute' : h < 0.95 ? `${Math.round(h * 60)} minutes` : `${Math.round(h)} ${Math.round(h) === 1 ? 'hour' : 'hours'}`);
/** The same for a wait counted in working hours. */
export const saysWork = (h) => saysTime(h).replace(/ (hours?)$/, ' working $1');
/**
 * One step further into a stage: what its score is made of, each as a title, what the title means, and bars of [name, value, 1 on the one to look at, the value in words].
 * areaName and kindName turn an id into the name the page shows.
 */
const WEEKLY = { time: 1, title: 'Builder time on new work, each week', tip: 'New work is anything a customer can use for the first time, or use better. The rest is fixes, upkeep and platform work.\nThe report can\u2019t see why a week was low: a run of fixes looks the same as nothing planned to start on.' };
export function digs(id, m, x, { areaName = String, kindName = String } = {}) {
  const d = m.behind?.[id], pc = (list, lit) => list.map(([n, v], i) => [n, v, i === lit ? 1 : 0, `${v}%`]), top = (l) => l.indexOf(Math.max(...l));
  const sizes = (list) => { const had = SIZES.map(([n], i) => [n, list[i]]).filter(([, v]) => v != null), hi = top(had.map((x) => x[1])); return had.length < 2 ? null : had.map(([n, v], i) => [n, v, i === hi ? 1 : 0, saysTime(v)]); };
  if (id === 'stock') return [{ week: 1, title: 'Weeks of planned work ready to start', tip: `Plans marked ready to build and not started, divided by the ${m.stock.pace} builds this team starts in a week. Each bar is the average of that week\u2019s working days.\nThe record of ready plans starts on ${nice(m.stock.since)}.` }];
  if (!d && !(id === 'plan' && m.read)) return id === 'ready' ? [WEEKLY] : [];
  return ({
    ready: () => [WEEKLY, { title: 'Where all the builder time went', tip: 'New work is in grey. The other three are where the rest went.', bars: d.kinds.map(([k, v], i) => [kindName(k), v, i ? 0 : 'off', `${v}%`]) },
      d.halves && { title: 'What the new work was', tip: 'By share of the builder time on new work. It isn\u2019t scored: a new product or a security push needs more groundwork.', bars: [['Customers can use it', d.halves[0], 'off', `${d.halves[0]}%`, 'The change by itself is something a person using the product can do, see or notice.'], ['Foundational', d.halves[1], 'off', `${d.halves[1]}%`, 'It needs a later change before anyone could notice, or it protects people without them seeing it: a design, a data model, an access check, backups.']] }].filter(Boolean),
    plan: () => { const R = m.read, sure = R && R.n >= LEAST.read, asks = d?.asks && { at: 'side', title: 'Questions people raised on each project while it was being built', tip: `For the ${d.asks.n} projects where questions can be read. Questions from an automatic plan check are left out. Bigger projects raise more.`, bars: ['None', '1 or 2', '3 to 5', 'Over 5'].map((n, i) => [n, d.asks.split[i], i > 1 ? 1 : 0, `${d.asks.split[i]}%`]) };
      const of = (n, all) => Math.round((100 * n) / all), gaps = sure && R.plans >= LEAST.some ? ASKED.map(([q, n], i) => [n, of(R.missing[i], R.plans), 0, `${of(R.missing[i], R.plans)}%`, `${ASKED_SAYS[q]}\n${R.asked[i] ? `Missing from ${R.missing[i]} of the ${R.plans} plans read.${R.asked[i] < R.plans ? ` The other ${R.plans - R.missing[i]} have it or don\u2019t need it.` : ''}` : 'None of the plans read needed it.'}`]).sort((a, b) => b[1] - a[1]) : null, where = [['Yes, written first', 'A ticket, issue, spec or early description that was first written before the first commit.'], ['Yes, but nobody could open it', 'The pull request names a plan nobody could read here. Its description stands in for the plan, and has to answer every question but the one about a design.'],
        ['No, only described afterwards', 'The only thing written down was the description on the finished pull request. It says what was built, so it can\u2019t show what was decided first.'], ['No, nothing found', 'No plan was found, and the pull request had no description. A plan kept where your agent couldn\u2019t look lands here too, unless the pull request names it.']];
      if (gaps?.[0][1]) gaps[0][2] = 1;
      return [gaps && { at: 'main', title: 'What plans were missing, by share of plans', says: 'What plans were missing', tip: `An agent asked up to six questions of the ${R.plans} plans it read, and copied the words that answer each one. A plan is clear when it misses at most one.${R.above == null ? '' : `\n${R.above ? `${R.above} of the ${R.plans} were read together with what sits above them, such as an epic or a parent issue.` : 'Nothing was found above any of them, such as an epic or a parent issue.'}`}`, bars: gaps },
        sure && { at: gaps ? 'side' : 'main', title: 'Was a plan written before building started?', tip: `The share of the ${R.n} projects of new work that were read, each with ${PLAN_LINES} changed lines or more. Smaller ones need no written plan, so they are left out.\n${PROJECT}${R.shut ? `\nOver the whole report, ${R.shut} more ${R.shut === 1 ? 'project is' : 'projects are'} left out, because the plan they name wasn\u2019t opened.` : ''}`, bars: where.map(([n, tip], i) => [n, of(R.from[i], R.n), i > 1 ? 1 : 0, `${of(R.from[i], R.n)}%`, `${tip}\n${R.from[i]} of ${R.n} projects.`]).filter(([, v], i) => v || i !== 1) }, asks,
        // Only a fair comparison is worth drawing: pieces of about the same size, with enough fixes between them to say anything.
        sure && R.held && Math.max(...R.held.map((h) => h.lines)) <= 2 * Math.min(...R.held.map((h) => h.lines)) && R.held[0].fixed + R.held[1].fixed >= 10 && { at: 'more', title: 'New work that needed a fix, by how it was planned', tip: `New pull requests that needed a fix within 3 weeks, out of all of them. Size can explain a gap: the middle piece with a clear plan changed ${R.held[0].lines.toLocaleString('en-US')} lines, and the middle one without changed ${R.held[1].lines.toLocaleString('en-US')}.`, bars: R.held.map((h, i) => [i ? 'No clear plan' : 'A clear plan', of(h.fixed, h.new), i, `${of(h.fixed, h.new)}% (${h.fixed} of ${h.new})`]) }]; },
    // `at` says where a panel goes: 'main', 'side' or 'more'. `week` is the stage's own graph by week, drawn by the page.
    par: () => [{ at: 'main', title: 'Pull requests a builder works on in a day, by share of days', tip: `Over ${d.days} building days. Pull requests agents worked on alone are left out here.`, bars: pc([['1', d.on[0]], ['2 or 3', d.on[1]], ['4 to 6', d.on[2]], ['7 or more', d.on[3]]], top(d.on)) },
      { at: 'side', week: 1 },
      d.once && { at: 'side', title: 'Most being built at the same moment, by share of days', tip: 'The most pull requests a builder had between first commit and ready for review at one time that day. Work before the first commit can\u2019t be seen, so the real number is higher.', bars: pc([['1', d.once[0]], ['2', d.once[1]], ['3 or 4', d.once[2]], ['5 or more', d.once[3]]], top(d.once)) }],
    build: () => [{ at: 'main', title: 'How long builds take, by share of pull requests', tip: 'From first commit to ready for review. Time as a draft counts as building.', bars: pc([['Under an hour', d.took[0]], ['1 to 4 hours', d.took[1]], ['4 to 24 hours', d.took[2]], ['Over a day', d.took[3]]], top(d.took)) },
      { at: 'side', title: 'Time until 3 in 4 are ready, by lines changed', tip: 'From first commit to ready for review.', bars: sizes(d.size) },
      { at: 'side', week: 1 }],
    test: () => [((back, any) => ({ at: 'main', title: `What happened to ${d.n.toLocaleString('en-US')} new pull requests within 3 weeks`, tip: `${d.came} needed a fix.${d.read ? ` ${d.touched - d.came} more had lines changed by a later fix, and an agent that read it judged it repaired something else.` : ''}`, bars: [['Needed a fix', back, 1, `${back}%`], ...(d.read ? [['Touched by another fix', any - back, 0, `${any - back}%`]] : []), ['No fix touched them', 100 - any, 0, `${100 - any}%`]] }))(Math.round(m.back), Math.max(Math.round(m.back), Math.round((100 * d.touched) / d.n))),
      d.soon && { at: 'side', card: 1, title: `How soon the ${d.came} fixes came after merging`, tip: 'One within a day is often one that trying the change would have caught.', bars: pc([['Within a day', d.soon[0]], ['2 to 7 days', d.soon[1]], ['8 to 21 days', d.soon[2]]], top(d.soon)) },
      d.size && { at: 'side', title: 'Share that needed a fix, by lines changed', tip: 'A bigger pull request also has more lines that could need fixing.', bars: ((l) => pc(l, top(l.map((y) => y[1]))))(SIZES.map(([n], i) => [n, d.size[i]]).filter(([, v]) => v != null)) },
      { at: 'more', week: 1 }],
  }[id]?.() || []).filter((y) => y && (y.bars || y.week || y.time));
}

const WHEN = ['Before 3 pm', 'After 3 pm', 'Friday after 3, weekend'], CLOCK = 'by the clock most of the team\u2019s commits were made on';
/** The steps from first commit to merged, for each way a team can review: [what it is called, the stage or wait that scores it]. */
const STEP_NAMES = { people: [['Building', 'build'], ['Waiting for a person', 'review'], ['In review', 'approve'], ['Approved, not merged', 'merge']], ai: [['Building', 'build'], ['Waiting for AI', null], ['After AI\u2019s review', 'whole']], none: [['Building', 'build'], ['Ready, not merged', null]] };
/**
 * What is behind Review speed. The main graph is the whole way from first commit to merged, split into its steps, whoever reviews. What sits beside it depends on the way the team reviews.
 * s: every stage's score in this window. L: the levels.
 */
function reviewDigs(m, s, L, way) {
  const d = m.behind?.review, w = m.behind?.seen, how = way === 'both' || way === 'people' ? 'people' : way, W = how && w?.way[how];
  // A step that waits on a person is said and scored in working hours, and every other in all of them.
  const byHand = (step) => how === 'people' && step in L.review && m.waits, took = (step, h) => (byHand(step) ? m.waits[step] : h);
  if (!w) return [];
  const lit = (l, say = saysTime) => { const hi = Math.max(...l.map((x) => x[1])); return l.map(([n, v]) => [n, v, v === hi ? 1 : 0, say(v)]); }, few = (names, list) => names.map((n, i) => [n, list?.[i]]).filter(([, v]) => v != null), sized = (list) => few(SIZES.map(([n]) => n), list), pc = (l) => { const hi = Math.max(...l.map((x) => x[1])); return l.map(([n, v]) => [n, v, v === hi ? 1 : 0, `${v}%`]); };
  const kOf = (step, h) => (step === 'build' ? s.build.k : step === 'whole' ? s.review.k : step && how === 'people' ? upTo(hours(took(step, h)), L.review[step]) : null), started = how === 'people' ? s.review.slow : how === 'ai' ? 'whole' : null;
  const whose = { at: W ? 'side' : 'main', title: 'Who reviews before it merges, by share of pull requests', tip: `Of ${w.n.toLocaleString('en-US')} merged pull requests.${d?.ai ? ` AI gives its first review ${d.ai.slow < 0.95 ? `within ${saysTime(d.ai.slow)}` : inside(d.ai.slow)}, for 3 in 4 of those where it left one.` : ''}`, bars: pc([['AI and a person', w.who[0]], ['Only a person', w.who[1]], ['Only AI', w.who[2]], ['Nobody', w.who[3]]]) };
  const timed = how === 'people' ? [d?.when, d?.size, 'Time until 3 in 4 get a person\u2019s review'] : [w.when, w.size, 'Time until 3 in 4 are merged'], when = few(WHEN, timed[0]), size = sized(timed[1]), bigger = size.length > 1 && size.at(-1)[1] >= 2 * size[0][1];
  return [
    W && { at: 'main', title: 'Where the time goes from first commit to merged, each week, nights and weekends included', tip: `Each bar is how long 3 in 4 took that week, split by the share of the hours each step took.${how === 'people' && d ? ` ${d.off}% of the time after building was nights and weekends, so each wait for a person is given below in working hours, 9 to 5 on weekdays.` : ''} The figures below cover the dates you picked. The times don\u2019t add up, because a different quarter of the work is slowest at each step.${how === 'ai' ? ' AI is timed where it left a review with a time.' : ''}`, way: { how, within: saysTime(W.through), steps: (how === 'people' && W.hours.length > 4 ? [STEP_NAMES.people[0], ['AI review and fixes', null], ...STEP_NAMES.people.slice(1)] : STEP_NAMES[how]).map(([n, step], i) => [n, W.hours[i] < 1 ? 'Under 1%' : `${W.hours[i]}%`, W.slow[i] == null ? '\u2013' : byHand(step) ? saysWork(took(step, W.slow[i])) : saysTime(W.slow[i]), kOf(step, W.slow[i]), step != null && step === started ? 1 : 0]) } },
    when.length > 1 && { at: 'side', title: `${timed[2]}, nights and weekends included, by when it was ready`, tip: `${CLOCK[0].toUpperCase()}${CLOCK.slice(1)}.`, bars: lit(when) },
    whose,
    how !== 'people' && bigger && { at: 'more', title: `${timed[2]}, by lines changed`, tip: 'From ready to merged.', bars: lit(size) },
    how === 'people' && d?.unasked >= 5 && { at: 'more', title: 'The wait for a person, before and after anyone was asked', tip: 'The share of all the working hours spent waiting for a person\u2019s first review.', bars: pc([['Nobody asked yet', d.unasked], ['Asked, still waiting', 100 - d.unasked]]) },
    how === 'people' && bigger && { at: 'more', title: 'Working hours until 3 in 4 get a person\u2019s review, by lines changed', tip: `${START(d)} It counts 9 to 5 on weekdays.`, bars: lit(size) },
  ].filter(Boolean);
}

const START = (d) => (d?.ai ? 'The wait starts once the author has finished with AI\u2019s first review: at their last change before a person is asked.' : 'The wait starts when a pull request is ready, and time as a draft is left out.');
/** What a stage's figure cannot show, in this team's own numbers. */
function blindTo(id, m, s, i = 0) {
  const d = m.behind?.[id], w = s.review;
  return {
    ready: 'Why it happened. A week spent on fixes looks the same as having nothing planned to start on. An agent sorted each pull request by kind of work, so a few could belong elsewhere.',
    plan: m.read ? `Whether it was the right thing to build. ${m.read.of > m.read.n && i === 0 ? `An agent read ${m.read.n} of the ${m.read.of} projects of new work, so the true figure could be up to ${m.read.off} points higher or lower. ` : ''}Plans kept in a chat, a call or someone\u2019s head can\u2019t be seen, so they count as no plan. So does a plan written after its build began, but only where the tracker kept that day, so recent weeks can look worse than older ones.` : '',
    stock: m.stock ? `Whether they\u2019re the right things to build. Only plans your tracker marks as ready count, so a draft, or one agreed in a chat, isn\u2019t here. The record starts on ${nice(m.stock.since)}.` : '',
    par: 'How many were being built at once. Small ones done one after another count the same.',
    build: d ? `Work before the first commit. ${d.once}% of these had one commit or none before they were ready, so little of their building shows.` : '',
    test: d ? `${d.read ? `An agent judged which fixes count. Counting every one, it would be ${Math.round((100 * d.touched) / d.n)}%.` : 'Nobody has read these fixes, so some may have repaired nothing.'} It can\u2019t say whether testing, review or the plan missed the problem.` : '',
    review: w.way === 'ai' ? 'Whether AI caught the problems. No person checks this work, so read it beside Test quality.' : w.slow ? `Whether a review was careful. Working hours are 9 to 5 on weekdays ${CLOCK}, so evening work and other time zones aren\u2019t seen. ${START(d)}${d?.off ? ` The whole wait is longer: ${d.off}% of it was nights and weekends.` : ''}` : '',
    out: m.real > m.out ? 'How useful each one was. Lines stand in for size here, and a small fix can be as much work as a big change.' : 'How big or how useful each one was. Each counts as one.',
  }[id] || '';
}

/** The second line of the headline: what to look at first, in words anyone can follow. */
export function saysStart(start, s) {
  if (!start) return LINE.some((x) => s[x.id].k === 'great') ? 'Every stage of the building is Exceptional.' : '';
  if (start.mark === 'Next') return `${LINE.find((x) => x.id === start.id).name} has the most room to grow.`;
  return {
    ready: s.ready.over ? 'So much builder time goes on new work that little is left for upkeep.' : 'Too little builder time goes on new work.',
    plan: 'Too much new work starts without a clear plan.',
    stock: s.stock?.over ? 'More plans are waiting than builders can start before they go stale.' : 'Builders have too few plans ready to start on.',
    par: 'Each builder has too little in progress at once.',
    build: 'Builds take too long to reach review.',
    test: 'Too much new work comes back for a fix.',
    review: { review: 'Finished work waits too long for a person\u2019s review.', approve: 'Finished work waits too long for approval.', merge: 'Approved work waits too long to merge.' }[s.review.slow] || 'Finished work waits too long to merge.',
  }[start.id];
}
/** The first line: the share of time on the bets, held to what the founder expected when they said. */
export const saysBets = (share, goal) => {
  const v = Math.round(share), d = goal == null ? 0 : v - goal;
  return `${v}% of builder time went on your bets${goal == null ? '' : d <= -3 ? `, not the ${goal}% you expected` : d >= 3 ? `, more than the ${goal}% you expected` : `, close to the ${goal}% you expected`}.`;
};

/**
 * What the top of the page draws, for the whole window and then each period.
 * bets: the share of time on the bets in each of the four, or null with none named. goal: the share the founder expected.
 */
export function lineFor(line, { B, stage, on: may, bets, goal, names }) {
  const way = wayOf(line.all, may), on = { ...may, way }, notes = B.line.review;
  const L = levelsOf(B, stage), r = Math.round, linked = line.all.from.plan + line.all.from.ticket >= 5;
  return [line.all, ...line.p].map((m, i) => {
    const s = score(m, L, i && on.mergesBy?.[i - 1] === false ? { ...on, merges: false } : on), start = startWith(s), three = (id) => { if (i) return {}; const p = line.p.map((x) => { const y = score(x, L, on); if (id === 'review' && y.review.k !== 'none' && way !== 'ai') y.review.slow = s.review.slow || y.review.slow; return exact(id, x, y, L); }); return p.filter((v) => v != null).length < 2 ? {} : { p: p.map((v) => (v == null ? null : +v.toFixed(2))), to: id === 'par' ? line.pace?.to ?? null : id === 'out' ? outTo(line.p, p) : heading(id, p) }; }, plan = r(m.from.plan), ticket = r(m.from.ticket);
    return {
      // Review shows where the time goes even when nothing scores it, since that is all a team with no review has to go by.
      stages: shownStages(line).map((x) => ({ ...tell(x.id, m, s, L), ...(s[x.id].near && { near: +s[x.id].near.toFixed(2) }), ...(s[x.id].k !== 'none' && three(x.id)), ...(s[x.id].k !== 'none' && { sum: x.id === 'stock' ? [m.stock.plans, m.stock.pace] : x.id === 'plan' ? [m.read.good, m.read.n, m.read.of, m.read.off] : m.sums?.[x.id] }), ...(x.id === 'review' ? { way, digs: reviewDigs(m, s, L, way), ...(way === 'ai' && { note: notes.aiOnly }) } : (s[x.id].k !== 'none' || (x.id === 'plan' && s.plan.why === 'unread' && m.behind?.plan)) && { digs: digs(x.id, m, tell(x.id, m, s, L), names) }), ...(s[x.id].k !== 'none' && { ...place(x.id, m, s, L), blind: blindTo(x.id, m, s, i) }) })),
      ...((W) => ({ through: W ? r(W.through) : null, half: W ? r(W.half) : null }))(way && m.behind?.seen?.way[['both', 'people'].includes(way) ? 'people' : way]), start, out: s.out.k === 'none' ? null : Math.round(m.out * 10) / 10,
      say: [bets ? saysBets(bets[i], goal) : `${r(m.fresh)}% of builder time went on new work.`, saysStart(start, s)].filter(Boolean),
      by: { ...(bets ? { bet: [r(bets[i]), 100 - r(bets[i])] } : { kind: [r(m.fresh), 100 - r(m.fresh)] }), ...(linked && { plan: [plan, ticket, Math.max(0, 100 - plan - ticket)] }) },
    };
  });
}

/**
 * A finding for each stage a card can be about. The wait for a review and the number merged have findings of their own, so Review speed uses those.
 * One is there for every stage the page scores under Exceptional, and `why` is what its card says when the story brings no words of its own.
 */
/** The exact figure behind a stage's score in one period, or null where that period has too little to score. */
const exact = (id, m, s, L) => (s[id].k === 'none' ? null : id === 'ready' ? m.fresh : id === 'stock' ? m.stock.weeks : READ[id](m, L, s)[0]);
/** The stages where more is better, and those where less is. New work and ready plans have a range, so a change in them is neither. */
const BETTER = { plan: 1, par: 1, out: 1, build: -1, test: -1, review: -1, rework: -1 };
/**
 * Which way a measure is heading: 'down' when it got worse, 'up' when it got better, or null. p: its exact figure in each period.
 * It has to change by a quarter from the first period to the last, and a share by enough points that a few pull requests or plans can't do it.
 */
export function heading(id, p) {
  const [a, c] = [p[0], p[2]], points = { plan: 20, test: 3, rework: 2 }[id] || 0;
  if (!BETTER[id] || a == null || c == null || Math.abs(c - a) < points || Math.max(a, c) < 1.25 * Math.min(a, c) || (['build', 'review'].includes(id) && Math.max(a, c) < 1)) return null;
  return (c - a) * BETTER[id] > 0 ? 'up' : 'down';
}

/** Output is improving only when pull requests and the code in them are both up, or splitting the same work into more of them would pass for more work. It slips only when fewer pull requests merged: smaller ones alone are never less work. */
export const outTo = (each, p) => { if (each[0]?.code == null) return heading('out', p); const to = heading('out', each.map((x) => x.real)); return to === 'up' && heading('out', each.map((x) => x.code)) !== 'up' ? null : to; };
/** More merged and no more code to go with it, because each one got smaller. each: every period's { real, code }. */
export const onlySmaller = (each) => heading('out', each.map((x) => x.real)) === 'up' && heading('out', each.map((x) => x.code)) !== 'up';

/** How many of the last weeks to leave out, because work done in them may not have merged yet. lags: days from each day's work on a pull request to its merging. Null when too much takes longer than two weeks. */
export const unsettled = (lags) => { const within = (d) => lags.filter((x) => x <= d).length >= 0.9 * lags.length; return lags.length < 30 ? null : within(7) ? 1 : within(14) ? 2 : null; };
/**
 * How many pull requests each builder works on in a day, in a typical one of the last four weeks and a typical week before those.
 * The middle week of each side, so a busy fortnight can't pass for the usual. weeks: the figure in each, or null. left: how many of the last to leave out.
 */
export function pace(weeks, left) {
  const l = left == null ? [] : weeks.slice(0, weeks.length - left), mid = (x) => { const s = x.filter((v) => v != null).sort((a, b) => a - b), n = s.length; return Math.round(5 * (s[Math.floor((n - 1) / 2)] + s[Math.floor(n / 2)])) / 10; }, some = (x) => x.filter((v) => v != null).length;
  const before = l.slice(0, -4), last = l.slice(-4);
  if (some(before) < 4 || some(last) < 3) return null;
  const a = mid(before), b = mid(last);
  return { before: a, now: b, to: b <= 0.75 * a ? 'down' : b >= 1.25 * a ? 'up' : null, left };
}

/** Is one step of review getting slower? p: what 3 in 4 took in each period. levels: that step's own. first: the wait for a first review, which is worth a look even while it is on target. n: how many pull requests each period holds. */
export const slipped = ({ p, levels, first, n = [] }) => { const [a, , b] = p; if (a == null || b == null || n.length && Math.min(n[0], n[2]) < LEAST.reviewed) return false;
  // Printed to one place, so a card never says a step went up from a figure to the same one.
  return a >= 0.5 && b >= 1.25 * a && upTo(hours(b), levels) !== 'great' && (first || hours(b) > levels[1]); };

export function stageFindings(stages) {
  const WHY = { stock: (x) => (x.over ? 'A plan that waits describes a product that has moved on.' : 'When a build ends with no plan ready, the builder waits or starts on something nobody planned.'), plan: () => 'What a plan leaves out gets decided during the build, by the builder or the agent.', ready: () => 'New work waits while builders are on fixes, upkeep or platform work.',
    review: () => 'Only AI reviews here, and the work still waits before it merges.', par: () => 'One builder can run several agents at once, as long as reviews keep up.', build: () => 'The longer a build runs, the more changes under it.', test: () => 'Every fix takes time from new work.' };
  return stages.filter((x) => WHY[x.id] && (x.id !== 'review' || x.way === 'ai') && !['none', 'great'].includes(x.k)).map((x) => ({ id: `stage.${x.id}`, type: { ready: 'mixcheck', stock: x.over ? 'waiting' : 'runout', plan: 'planless', par: 'room', build: 'slow', test: 'untested', review: 'aiwait' }[x.id], on: 'line', subject: x.id, confidence: 'count', big: null, text: `${LINE.find((y) => y.id === x.id).name} is ${x.label}: ${x.big} ${x.unit}.`, why: WHY[x.id](x), stage: x, prs: [] }));
}
