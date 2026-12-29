// Where pull requests wait between ready and merged, and how many are open at once. numbers.mjs calls it.
// What a person is waited on for is scored in working hours, 9 to 5 on weekdays, since nobody reviews at night. Where the time went is shown in every hour, because the work waits through the nights too.
import { addDays, saysHours } from './lib.mjs';

/** Days after which an open pull request counts as forgotten and not as work in progress. */
export const FORGOTTEN = 30;
/** Fewer reviewed pull requests than this say nothing steady about a team. */
const ENOUGH = 30;
export const STAGES = [['review', 'Waiting for a person\u2019s first review'], ['approve', 'In review, not yet approved'], ['merge', 'Approved, not merged']];

const HOUR = 36e5;
const DAY = 864e5;
/** Hours between two moments, nights and weekends included. */
export const spent = (from, to) => Math.max(0, to - from) / HOUR;
/** The working hours between two moments, 9 to 5 on weekdays, on a clock `offset` minutes from UTC. */
export function workHours(from, to, offset) {
  const [a, b] = [from + offset * 6e4, to + offset * 6e4];
  let t = 0;
  for (let d = Math.floor(a / DAY) * DAY; d < b; d += DAY) if (![0, 6].includes(new Date(d).getUTCDay())) t += Math.max(0, Math.min(b, d + 17 * HOUR) - Math.max(a, d + 9 * HOUR));
  return t / HOUR;
}

/** "+05:30" as minutes. A time in UTC usually comes from a machine and not from a person's own clock, so it is no answer. */
const offsetOf = (date) => { const m = String(date).match(/([+-])(\d\d):(\d\d)$/); return m && (+m[2] || +m[3]) ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : null; };
const at = (list, f) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.round(f * (s.length - 1))] : 0; };
const sum = (list) => list.reduce((s, v) => s + v, 0);

/** When one pull request was ready for review, and the hours between two moments with its time as a draft left out, since that is work still going on. first: the first review, or the merge when nobody gave one. */
function clockOf(x, merged, first) {
  const opened = Date.parse(x.opened);
  const events = x.events.map(([k, t]) => [k, Date.parse(t)]).sort((a, b) => a[1] - b[1]);
  const turns = events.filter(([k]) => k !== 'asked');
  const drafts = [];
  let since = turns[0]?.[0] === 'ready' ? opened : null;
  for (const [k, t] of turns) { if (k === 'ready' && since !== null) { drafts.push([since, t]); since = null; } else if (k === 'draft' && since === null) since = t; }
  if (since !== null) drafts.push([since, merged]);
  const net = (a, b, count = spent) => (b <= a ? 0 : Math.max(0, count(a, b) - sum(drafts.map(([s, e]) => (Math.min(b, e) > Math.max(a, s) ? count(Math.max(a, s), Math.min(b, e)) : 0)))));
  return { events, net, ready: Math.max(opened, ...drafts.filter(([, e]) => e <= first).map(([, e]) => e)) };
}

/** The whole wait of one pull request, ready to merged, whoever reviewed it, and how much of it came before the AI reviewer's first review (null where none has a time). */
export function wholeOf(x, mergedAt) {
  const merged = Date.parse(mergedAt), first = Math.min(merged, ...x.reviews.map(([, t]) => Date.parse(t))), { net, ready } = clockOf(x, merged, first), ai = x.ai && Date.parse(x.ai) <= merged ? Date.parse(x.ai) : null;
  return { whole: net(ready, merged), ai: ai == null ? null : net(ready, Math.max(ready, ai)) };
}

/**
 * The three stages of one pull request in every hour, and under `work` in working hours on a clock `offset` minutes from UTC. Null when nobody else approved it.
 * A person can only be waited on once the author is done, so the wait starts after the AI reviewer's first review and the author's last change to answer it. `fix` is the time before that.
 * In the same way, what the author changes after approval is still review, and the wait to merge starts at the last change. commits: when each commit was made.
 */
export function stagesOf(x, mergedAt, offset, commits = []) {
  const merged = Date.parse(mergedAt);
  const reviews = x.reviews.map(([state, t]) => [state, Date.parse(t)]).filter(([, t]) => t <= merged).sort((a, b) => a[1] - b[1]);
  const approved = reviews.find(([state]) => state === 'APPROVED')?.[1];
  if (!approved) return null;
  const first = reviews[0][1], { events, net, ready } = clockOf(x, merged, first);
  const asked = events.find(([k, t]) => k === 'asked' && t <= first)?.[1];
  const working = (a, b) => workHours(a, b, offset), last = (a, b) => Math.max(0, ...commits.filter((t) => t > a && t <= b));
  const ai = x.ai && Date.parse(x.ai) <= first ? Date.parse(x.ai) : null, start = ai === null ? ready : Math.max(ready, ai, last(ai, asked ?? first)), done = Math.max(approved, last(approved, merged));
  return { at: start, fix: net(ready, start), work: { review: net(start, first, working), approve: net(first, done, working), merge: net(done, merged, working), unasked: asked ? net(start, Math.max(start, asked), working) : 0 }, review: net(start, first), approve: net(first, done), merge: net(done, merged),
    // The AI reviewer's own first review, where one left it before this merged. It is never part of the waits above.
    ai: x.ai && Date.parse(x.ai) <= merged ? net(ready, Math.max(ready, Date.parse(x.ai))) : null };
}

/** The AI reviewers whose plain comments are read. One that finds nothing often leaves only a comment, with no review and no time it finished. */
const AI_REVIEWER = /coderabbit|cubic|copilot|greptile|bugbot|cursor|graphite|qodo|codium|sourcery|codex|gemini-code-assist|ellipsis|korbit|claude/i;
const CLEAN = /no actionable comments|(found|generated) no (new )?(issues|comments|problems)|no (issues|problems|bugs) (were )?found|did(n['\u2019]t| not) find any (major |new )?(issues|problems|bugs)/i;
/** Did an AI reviewer say it looked and found nothing? comments: [author's login, whether it is a bot, the text]. */
export const lookedClean = (comments) => comments.some(([login, bot, body]) => bot && AI_REVIEWER.test(login) && CLEAN.test(body));

/** Did an AI reviewer pass this change as a check, with no review or comment to show for it? checks: [name, how it ended, what it says]. */
const AI_CHECK = /coderabbit|cubic|greptile|bugbot|sourcery|qodo|ellipsis|korbit|(copilot|graphite|codex|claude|gemini|\bai\b).{0,12}review/i;
export const passedByAi = (checks) => checks.some(([name, ended, says]) => AI_CHECK.test(name || '') && /^(success|neutral)$/i.test(ended || '') && !/skip|limit|disabled|paused/i.test(says || ''));

/** Who reviewed one pull request before it merged: when a person first did and what that review said, when the AI reviewer first did, and which came first. */
export function firstOf(x, mergedAt) {
  const merged = Date.parse(mergedAt), people = x.reviews.map(([state, t]) => [state, Date.parse(t)]).filter(([, t]) => t <= merged).sort((p, q) => p[1] - q[1]);
  const ai = x.ai && Date.parse(x.ai) <= merged ? Date.parse(x.ai) : null, person = people[0]?.[1] ?? null;
  return { person, ai, clean: x.clean ?? null, said: people[0]?.[0] ?? null, first: person == null && ai == null ? 'none' : ai != null && (person == null || ai < person) ? 'ai' : 'person', changes: people.some(([state]) => state === 'CHANGES_REQUESTED') };
}

/** The clock most of the team's commits were made on, as minutes from UTC. */
export const usualOffset = (keys, dates) => {
  const tally = new Map();
  for (const key of keys) for (const d of dates.get(key) || []) { const o = offsetOf(d); if (o !== null) tally.set(o, (tally.get(o) || 0) + 1); }
  return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
};

/** The fewest pull requests a part of the product needs before its own wait is shown. */
const PART = 10;

/**
 * rows: the report's pull requests, each with a key and a period. merged: key -> when it merged. dates: key -> its commit
 * dates, with the author's own offset. R: reviews.json. builders: full-time builders in each period. weeks: the first day of each full week.
 */
export function waits({ rows, merged, dates, R, cfg, periods, builders, weeks }) {
  const usual = usualOffset(rows.map((r) => r.key), dates);

  const longest = (l, id) => [...l].sort((a, b) => b.s.work[id] - a.s.work[id]).slice(0, 8).filter(({ s }) => s.work[id] > 0).map(({ r }) => r.key);
  const list = rows.filter((r) => R.prs[r.key]).map((r) => ({ r, s: stagesOf(R.prs[r.key], merged.get(r.key), usual, (dates.get(r.key) || []).map((d) => Date.parse(d)).filter(Boolean)) })).filter((x) => x.s);
  const all = sum(list.map(({ s }) => s.fix + s.review + s.approve + s.merge));
  const stages = list.length < ENOUGH || !all ? [] : STAGES.map(([id, name]) => ({
    id, name,
    share: (100 * sum(list.map(({ s }) => s[id]))) / all,
    // What the slowest quarter goes over in working hours, and the same in each period, null where too few merged to say.
    slow: at(list.map(({ s }) => s.work[id]), 0.75),
    p: [0, 1, 2].map((p) => { const l = list.filter(({ r }) => r.period === p); return l.length < 3 ? null : at(l.map(({ s }) => s.work[id]), 0.75); }),
    n: [0, 1, 2].map((p) => list.filter(({ r }) => r.period === p).length),
    // And in each week, left empty where too few merged to say.
    weeks: weeks.map((start) => { const l = list.filter(({ r }) => r.merged >= start && r.merged <= addDays(start, 6)); return l.length < 3 ? null : at(l.map(({ s }) => s.work[id]), 0.75); }),
    prs: longest(list, id),
    late: longest(list.filter(({ r }) => r.period === 2), id), // the same, among those merged in the last period
    // And by part of the product, over the whole window and in the last period: its id, how many merged there and what the slowest quarter goes over. A part with only a few says nothing steady, so it is left out.
    areas: [list, list.filter(({ r }) => r.period === 2)].map((of) => [...new Set(of.map(({ r }) => r.area))].map((a) => { const l = of.filter(({ r }) => r.area === a); return [a, l.length, at(l.map(({ s }) => s.work[id]), 0.75)]; }).filter(([, n]) => n >= PART).sort((x, y) => y[2] - x[2])),
  }));
  // The three together: how long the slowest quarter takes from ready to merged, and how each week's hours split between them.
  const whole = ({ s }) => s.fix + s.review + s.approve + s.merge;
  const total = !stages.length ? null : { slow: at(list.map(whole), 0.75), weeks: weeks.map((start) => {
    const l = list.filter(({ r }) => r.merged >= start && r.merged <= addDays(start, 6)); const hours = sum(l.map(whole)); const slow = at(l.map(whole), 0.75);
    return l.length < 3 ? null : STAGES.map(([id]) => (hours ? (slow * sum(l.map(({ s }) => s[id]))) / hours : 0)); }) };
  const waited = sum(list.map(({ s }) => s.work.review));

  // Counted at noon on each weekday, for the team's usual clock.
  const spans = R.open.map(([a, b]) => [Date.parse(a), Math.min(b ? Date.parse(b) : Infinity, Date.parse(a) + FORGOTTEN * DAY)]);
  const days = [];
  for (let d = cfg.start; d <= cfg.end; d = addDays(d, 1)) {
    const noon = Date.parse(`${d}T12:00:00Z`) - usual * 6e4;
    if ([0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())) continue;
    const period = periods.findIndex((p) => d >= p.start && d <= p.end);
    days.push({ d, period, open: spans.filter(([a, b]) => a <= noon && b > noon).length / (builders[period] || 1) });
  }
  const mean = (l) => (l.length ? sum(l.map((x) => x.open)) / l.length : 0);
  // For the causes: are the pull requests that wait longest for a first review also the largest, and how old are the ones still open?
  const bySlow = [...list].sort((x, y) => y.s.work.review - x.s.work.review), cut = Math.floor(list.length / 4), mid = (l) => at(l.map(({ r }) => r.lines || 0), 0.5);
  const big = cut ? { n: cut, slow: mid(bySlow.slice(0, cut)), rest: mid(bySlow.slice(cut)) } : null;
  const last = Date.parse(`${cfg.end}T23:59:59Z`), ages = R.open.map(([a, b]) => [Date.parse(a), b ? Date.parse(b) : Infinity]).filter(([a, b]) => a <= last && b > last && last - a <= FORGOTTEN * DAY).map(([a]) => (last - a) / DAY);
  return { reviewed: list.length, stages, total, unasked: waited ? (100 * sum(list.map(({ s }) => s.work.unasked))) / waited : 0, big,
    open: { days, perBuilder: mean(days), p: [0, 1, 2].map((p) => mean(days.filter((x) => x.period === p))), now: { n: ages.length, old: ages.filter((d) => d > 14).length, half: Math.round(at(ages, 0.5)) } } };
}

/** How a wait stands against its stage's two limits, [Room to grow up to, Fair up to], in the whole working hours it is shown in. */
export const waitHealth = ([healthy, near], hours) => (Math.round(hours) <= healthy ? 'Room to grow or better' : Math.round(hours) <= near ? 'Fair' : 'Poor');
/** What the slowest quarter went over, as the end of a sentence. */
export const saysSlow = (h) => (Math.round(h) < 1 ? '3 in 4 pull requests spent under an hour there' : `1 in 4 pull requests spent over ${saysHours(h, 'working ')} there`);
