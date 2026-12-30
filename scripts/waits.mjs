// Where pull requests wait between ready and merged, and how many are open at once. numbers.mjs calls it.
// One rule for every team: the working hours from ready to merged, 9 to 5 on weekdays, whoever reviews. Which reviewer it had, a person, AI or nobody, never changes how the wait is counted.
import { addDays } from './lib.mjs';

/** Days after which an open pull request counts as forgotten and not as work in progress. */
export const FORGOTTEN = 30;
/** The parts of the wait from ready to merged, in the order they come. */
export const PARTS = { fix: 'AI review and fixes', review: 'Waiting for a person', approve: 'In review', merge: 'Waiting to merge' };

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

/**
 * The steps a person's review adds to one pull request, in working hours on a clock `offset` minutes from UTC, or null when nobody else reviewed it. Where a person looked and nobody approved, the last look stands in for the approval.
 * A person can only be waited on once the author is done, so the wait starts after the AI reviewer's first review and the author's last change to answer it. The time before that is the AI review and its fixes.
 * In the same way, what the author changes after approval is still review, and the wait to merge starts at the last change. commits: when each commit was made.
 */
export function stagesOf(x, mergedAt, offset, commits = []) {
  const merged = Date.parse(mergedAt);
  const reviews = x.reviews.map(([state, t]) => [state, Date.parse(t)]).filter(([, t]) => t <= merged).sort((a, b) => a[1] - b[1]);
  if (!reviews.length) return null;
  const approved = (reviews.find(([state]) => state === 'APPROVED') || reviews.at(-1))[1];
  const first = reviews[0][1], { events, net, ready } = clockOf(x, merged, first);
  const asked = events.find(([k, t]) => k === 'asked' && t <= first)?.[1];
  const working = (a, b) => workHours(a, b, offset), last = (a, b) => Math.max(0, ...commits.filter((t) => t > a && t <= b));
  const ai = x.ai && Date.parse(x.ai) <= first ? Date.parse(x.ai) : null, start = ai === null ? ready : Math.max(ready, ai, last(ai, asked ?? first)), done = Math.max(approved, last(approved, merged));
  return { review: net(start, first, working), approve: net(first, done, working), merge: net(done, merged, working), unasked: asked ? net(start, Math.max(start, asked), working) : 0 };
}

/**
 * The wait of one pull request from ready to merged in working hours, and what it was spent on. The parts add up to the total.
 * With nobody but AI, what comes after the author's last change to answer it is the wait to merge. approved: whether a person approved it.
 */
export function waitOf(x, mergedAt, offset, commits = []) {
  const merged = Date.parse(mergedAt), first = Math.min(merged, ...x.reviews.map(([, t]) => Date.parse(t))), { net, ready } = clockOf(x, merged, first), working = (a, b) => workHours(a, b, offset);
  const total = net(ready, merged, working), s = stagesOf(x, mergedAt, offset, commits), ai = x.ai && Date.parse(x.ai) <= merged ? Date.parse(x.ai) : null;
  const fix = s ? Math.max(0, total - s.review - s.approve - s.merge) : ai === null ? 0 : net(ready, Math.max(ready, ai, ...commits.filter((t) => t > ai && t <= merged)), working);
  return { total, parts: { fix, review: s?.review || 0, approve: s?.approve || 0, merge: s ? s.merge : total - fix }, unasked: s?.unasked || 0, person: !!s, approved: x.reviews.some(([state, t]) => state === 'APPROVED' && Date.parse(t) <= merged) };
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
 * dates, with the author's own offset. R: reviews.json. builders: full-time builders in each period.
 */
export function waits({ rows, merged, dates, R, cfg, periods, builders }) {
  const usual = usualOffset(rows.map((r) => r.key), dates);

  const list = rows.filter((r) => R.prs[r.key]).map((r) => ({ r, w: waitOf(R.prs[r.key], merged.get(r.key), usual, (dates.get(r.key) || []).map((d) => Date.parse(d)).filter(Boolean)) }));
  // By part of the product, over the whole window and in the last period: its id, how many merged there and what the slowest quarter goes over. A part with only a few says nothing steady, so it is left out.
  const areas = (of) => [...new Set(of.map(({ r }) => r.area))].map((a) => { const l = of.filter(({ r }) => r.area === a); return [a, l.length, at(l.map(({ w }) => w.total), 0.75)]; }).filter(([, n]) => n >= PART).sort((x, y) => y[2] - x[2]);
  const byPerson = list.filter(({ w }) => w.person), waited = sum(byPerson.map(({ w }) => w.parts.review));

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
  const bySlow = [...byPerson].sort((x, y) => y.w.parts.review - x.w.parts.review), cut = Math.floor(bySlow.length / 4), mid = (l) => at(l.map(({ r }) => r.lines || 0), 0.5);
  const big = cut ? { n: cut, slow: mid(bySlow.slice(0, cut)), rest: mid(bySlow.slice(cut)) } : null;
  const last = Date.parse(`${cfg.end}T23:59:59Z`), ages = R.open.map(([a, b]) => [Date.parse(a), b ? Date.parse(b) : Infinity]).filter(([a, b]) => a <= last && b > last && last - a <= FORGOTTEN * DAY).map(([a]) => (last - a) / DAY);
  return { times: list.map(({ r, w }) => [r.key, Math.round(w.total * 100) / 100]).sort((a, b) => b[1] - a[1]), areas: [areas(list), areas(list.filter(({ r }) => r.period === 2))], unasked: waited ? (100 * sum(byPerson.map(({ w }) => w.unasked))) / waited : 0, big,
    open: { days, perBuilder: mean(days), p: [0, 1, 2].map((p) => mean(days.filter((x) => x.period === p))), now: { n: ages.length, old: ages.filter((d) => d > 14).length, half: Math.round(at(ages, 0.5)) } } };
}
