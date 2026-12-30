#!/usr/bin/env node
// Every number the report shows, and which findings hold up. Nothing here is judgement.
//   node scripts/numbers.mjs --run DIR
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AGENT_OWNED, against, ideals, COUNTED, DAY_HOURS, HOLDS, HTML, KINDS, KIND_SAYS, LABEL_KINDS, RECENT_DAYS, RESERVED, REVIEWED, REWORK_COUNTS, REWROTE, STEADY, addDays, args, benchmarks, diffDays, fail, failAll, loadRun, mainPage, need, nice, pct, readJson, rewrittenIn, rewrittenIs, rewrittenWhere, rewroteAs, rng, runDir, said, saysHours, show, teammates, writeJson } from './lib.mjs';
import { toRead } from './fixes.mjs';
import { saysSlow, waitHealth, waits } from './waits.mjs';
import { EASING, evidence, sentence } from './causes.mjs';
import { isJudged, readClear, readRepairs, LINE, lineFor, measure, readPlans } from './stages.mjs';
import { APART, SIZE_V, counted as countAt, linesOf, sameRepos, sizeOf, unitOf } from './size.mjs';

const o = args();
const dir = runDir(o);
const { P, A, labels, second, errors, counted, jobs } = loadRun(dir);
if (errors.length) failAll(errors, 'areas.json and the labels');
const cfg = P.config;
if (P.unit !== 'day') fail('this run was prepared by a kit that counted hours, and the kit now counts days. Run prepare.mjs again, then rework.mjs, then this.');
if (P.dayHours !== DAY_HOURS) fail('this run was prepared by a kit that counted a day another way. Run prepare.mjs again, then this.');
const R = readJson(need(join(dir, 'rework.json'), 'Run rework.mjs first.'));
if (!R.unavailable && (R.days !== RECENT_DAYS || R.v !== REWORK_COUNTS)) fail(`rework.json was made by an older kit, which ${R.days !== RECENT_DAYS ? 'looked back a different number of days' : 'kept fewer counts for each pull request'}. Run rework.mjs again, then this.`);
if (!R.done) fail(`the line check is still running (${Object.keys(R.prs).length} of ${counted.length} done). Wait for it, then run this again.`);
const reworkOn = !R.unavailable;
const betIds = new Set(A.bets.map((b) => b.id));
// With no bets named, the columns are the four kinds of work and nothing is counted as on or off a bet.
const hasBets = betIds.size > 0;
const areaName = Object.fromEntries(A.areas.map((a) => [a.id, a.name]));
const pieceName = (a, p) => (p === 'OTHER' ? `Other ${areaName[a].toLowerCase()} work` : A.areas.find((x) => x.id === a).pieces.find((x) => x.id === p).name);
const colName = (c) => (hasBets ? RESERVED[c] : KINDS[HOLDS[c]]) || A.bets.find((b) => b.id === c).name;
const span = Math.round(cfg.days / 3);

// ---- One row per pull request.
const rows = counted.map((p) => {
  const L = labels.get(p.key);
  const r = R.prs[p.key];
  // Rework: a fix whose removed lines were mostly merged in the days just before it.
  const rework = L.kind === 'fix' && reworkOn && r && r[0] >= 3 && r[1] * 2 >= r[0];
  const kind = rework ? 'rework' : LABEL_KINDS[L.kind];
  // What it did to the recent code it changed. Only replacing it or fixing it counts as rework: clean-up and building on it do not.
  const recent = (reworkOn && r?.[1]) || 0, part = recent ? rewroteAs(kind, r[0], r[3] || 0) : null;
  return { key: p.key, period: p.period, days: p.days, recent, part, rewrote: COUNTED.includes(part) ? recent : 0, changed: (reworkOn && r?.[2]) || 0, agentHours: p.agentHours || 0, byAgent: Boolean(p.byAgent), withAgent: Boolean(p.withAgent), group: p.group, owner: p.owner, merged: p.merged, lines: p.lines, planned: p.planned, area: L.area, piece: L.piece, bet: L.bet, fix: L.kind === 'fix', half: L.half, kind, col: null, said: null };
});
const byKey = new Map(rows.map((r) => [r.key, r]));

// The founder's answers: a piece, a group or one pull request, and the bet it serves.
const tied = new Map(A.areas.flatMap((a) => (a.pieces || []).filter((p) => p.bet).map((p) => [`${a.id}.${p.id}`, p])));
const pieceOf = (r) => `${r.area}.${r.piece}`;
const answers = [];
const bad = [];
const asked = existsSync(join(dir, 'overrides.tsv'));
// The founder's setting: place work by the tracker project it belongs to. Off unless ideal.json turns it on, since many teams' pull requests name no project.
const byProject = said(dir).projects === true;
if (asked) readFileSync(join(dir, 'overrides.tsv'), 'utf8').split('\n').forEach((line, i) => {
  const [target, to] = line.split('\t').map((x) => (x || '').trim());
  if (!target || target.startsWith('#')) return;
  const value = (to || '').toUpperCase();
  if (!betIds.has(value) && !['OUTSIDE', 'LIGHTS', 'PLATFORM'].includes(value)) return bad.push(`overrides.tsv line ${i + 1}: "${to}" is not a bet in areas.json, OUTSIDE, LIGHTS or PLATFORM`);
  answers.push({ at: `overrides.tsv line ${i + 1}`, target, value, isBet: betIds.has(value) });
  // An answer about a piece that areas.json ties to a bet replaces the tie.
  if (tied.has(target.toUpperCase())) for (const r of rows) if (pieceOf(r) === target.toUpperCase()) r.bet = null;
});

// A group of pull requests is one piece of work, so it goes to one place: the bet most of its time went to, or outside
// the strategy when most of it landed there. Otherwise a project is split up by the screens it happened to touch.
const placeOf = (r) => r.bet || (tied.get(pieceOf(r))?.bet === 'OUTSIDE' ? 'OUTSIDE' : null);
const groups = new Map();
for (const r of rows) (groups.get(r.group) ?? groups.set(r.group, []).get(r.group)).push(r);
for (const g of groups.values()) {
  if (g.length < 2) continue;
  const t = new Map();
  for (const r of g) t.set(placeOf(r), (t.get(placeOf(r)) || 0) + r.days);
  const [top, d] = [...t.entries()].sort((a, b) => b[1] - a[1])[0];
  if (top && d >= 0.6 * g.reduce((s, r) => s + r.days, 0)) for (const r of g) { r.bet = top === 'OUTSIDE' ? null : top; r.said = top === 'OUTSIDE' ? top : null; }
}

// A piece placed outside the strategy takes the work on it that nobody tied to a bet, unless the founder's answer says otherwise.
for (const r of rows) if (!r.bet && tied.get(pieceOf(r))?.bet === 'OUTSIDE' && !answers.some((a) => a.target.toUpperCase() === pieceOf(r))) r.said = 'OUTSIDE';

const answered = new Set();
for (const { at, target, value, isBet } of answers) {
  const piece = target.includes('.');
  const open = piece ? rows.filter((r) => pieceOf(r) === target.toUpperCase() && !r.bet) : rows.filter((r) => r.group === target || r.key === target);
  if (!open.length) { bad.push(`${at}: "${target}" matches no piece (AREA.PIECE) with work still to place, group (g12) or pull request`); continue; }
  answered.add(target.toUpperCase());
  // A bet, or OUTSIDE, takes all of a piece's work that has no bet yet, its fixes and upkeep included. LIGHTS and PLATFORM move its new work only, which can be none of it.
  for (const r of open) if (isBet || value === 'OUTSIDE' || !piece || r.kind === 'new') { r.bet = isBet ? value : null; r.said = isBet ? null : value; }
}
if (bad.length) failAll(bad, 'overrides.tsv');
for (const r of rows) r.col = r.bet || r.said || (r.kind === 'new' ? 'NONE' : r.kind === 'invest' ? 'PLATFORM' : r.kind === 'rework' ? 'REWORK' : 'LIGHTS');
const cols = [...A.bets.map((b) => b.id), 'NONE', 'PLATFORM', 'LIGHTS', ...(reworkOn ? ['REWORK'] : []), ...(rows.some((r) => r.col === 'OUTSIDE') ? ['OUTSIDE'] : [])];

// ---- Shares of time.
const sum = (list, f = (r) => r.days) => list.reduce((s, r) => s + f(r), 0);
const d2 = (v) => Math.round(v * 100) / 100; // builder-days, to a hundredth
const total = sum(rows);
const perTotal = [0, 1, 2].map((p) => sum(rows.filter((r) => r.period === p)));
const shares = (pick) => {
  const mine = rows.filter(pick);
  return { share: pct((100 * sum(mine)) / total), p: [0, 1, 2].map((p) => pct((100 * sum(mine.filter((r) => r.period === p))) / (perTotal[p] || 1))), days: d2(sum(mine)), prs: mine.length };
};

// ---- Which numbers would survive a different sample of the same team's weeks.
// Each builder-week is drawn again with replacement; a change counts only if it keeps its direction.
const rowOf = (k) => byKey.get(k);
const buckets = new Map();
for (const [key, who, day, share] of P.contrib) {
  const r = rowOf(key);
  if (!r) continue;
  const bucket = `${who}|${Math.floor(diffDays(day, cfg.end) / 7)}`;
  const b = buckets.get(bucket) ?? buckets.set(bucket, new Map()).get(bucket);
  for (const m of [`a:${r.area}`, `c:${r.col}`, `k:${r.kind}`, `b:${betIds.has(r.col) ? 'on' : 'off'}`, 't']) b.set(`${m}:${r.period}`, (b.get(`${m}:${r.period}`) || 0) + share);
}
const bucketList = [...buckets.values()];
const rand = rng(20260101);
const draws = [];
for (let i = 0; i < 400; i++) {
  const acc = new Map();
  for (let j = 0; j < bucketList.length; j++) for (const [k, v] of bucketList[Math.floor(rand() * bucketList.length)]) acc.set(k, (acc.get(k) || 0) + v);
  draws.push(acc);
}
const q = (list, f) => { const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.round(f * (s.length - 1))))]; };
function steady(metric) {
  const overall = [];
  const change = [];
  for (const d of draws) {
    const g = (k) => d.get(k) || 0;
    const t = [0, 1, 2].map((p) => g(`t:${p}`));
    const v = [0, 1, 2].map((p) => g(`${metric}:${p}`));
    overall.push((100 * (v[0] + v[1] + v[2])) / (t[0] + t[1] + t[2] || 1));
    change.push((100 * v[2]) / (t[2] || 1) - (100 * v[0]) / (t[0] || 1));
  }
  const holds = (lo, hi) => (q(change, lo) > 0 && q(change, hi) > 0) || (q(change, lo) < 0 && q(change, hi) < 0);
  return { lo: pct(q(overall, 0.1)), hi: pct(q(overall, 0.9)), confidence: holds(0.025, 0.975) ? 'solid' : holds(0.1, 0.9) ? 'likely' : 'noise', changeLo: pct(q(change, 0.1)), changeHi: pct(q(change, 0.9)) };
}

const values = { days: cfg.days, prs: rows.length, builderDays: pct(total) };
const put = (name, s, st) => {
  values[`${name}.share`] = s.share; values[`${name}.p1`] = s.p[0]; values[`${name}.p2`] = s.p[1]; values[`${name}.p3`] = s.p[2];
  values[`${name}.change`] = pct(s.p[2] - s.p[0]); values[`${name}.builderDays`] = s.days;
  if (st) { values[`${name}.lo`] = st.lo; values[`${name}.hi`] = st.hi; }
};
const areas = A.areas.map((a) => { const s = shares((r) => r.area === a.id); const st = steady(`a:${a.id}`); put(`area.${a.id}`, s, st); return { id: a.id, name: a.name, ...s, ...st }; });
const columns = cols.map((c) => { const s = shares((r) => r.col === c); const st = steady(`c:${c}`); put(`col.${c}`, s, st); return { id: c, name: colName(c), gate: Boolean(A.bets.find((b) => b.id === c)?.gate), ...s, ...st }; });
const kinds = Object.keys(KINDS).filter((k) => k !== 'rework' || reworkOn).map((k) => { const s = shares((r) => r.kind === k); const st = steady(`k:${k}`); put(`kind.${k}`, s, st); return { id: k, name: KINDS[k], says: KIND_SAYS[k].replace(' N ', ` ${RECENT_DAYS} `), ...s, ...st }; });
// Beside rework's share of time, a measure counted from the code: of every line the team changed, the share that replaced or fixed a line
// merged in the days just before. The published benchmark counts every change to a line that recent (`all`). Two kinds of those are not
// rework, so they are split off (`parts`): platform work clearing up after a change, and new work that mostly adds to what just merged.
const rewrittenOf = (list) => { const c = sum(list, (r) => r.changed); return c ? pct((100 * sum(list, (r) => r.rewrote)) / c) : null; };
const rewritten = reworkOn && sum(rows, (r) => r.changed) ? { share: rewrittenOf(rows), p: [0, 1, 2].map((p) => rewrittenOf(rows.filter((r) => r.period === p))), lines: sum(rows, (r) => r.changed), days: RECENT_DAYS, all: rewrittenIn(rows).all, parts: rewrittenIn(rows).parts } : null;
if (rewritten) { values['rewritten.share'] = rewritten.share; rewritten.p.forEach((v, i) => { if (v != null) values[`rewritten.p${i + 1}`] = v; });
  values['rewritten.all'] = rewritten.all; for (const k of Object.keys(REWROTE)) values[`rewritten.${k}`] = rewritten.parts[k]; }
// Where it sits: the same share for each part of the product and each bet, so the report can say where to plan better.
if (rewritten) { Object.assign(rewritten, rewrittenWhere(rows, A.areas, columns.filter((c) => !RESERVED[c.id])));
  for (const [set, list] of [['area', rewritten.areas], ['col', rewritten.bets]]) for (const x of list) { values[`rewritten.${set}.${x.id}.share`] = x.share; if (x.p[2] != null) values[`rewritten.${set}.${x.id}.p3`] = x.p[2]; } }
// Everything that is not on a bet, as one line, for the table of what changed.
const nobet = hasBets ? { ...shares((r) => !betIds.has(r.col)), ...steady('b:off') } : null;
// One rounding for the pair, so the two always add up to 100 wherever they are printed.
const onBets = !hasBets ? null : pct(100 - (100 * sum(rows.filter((r) => !betIds.has(r.col)))) / total);
// Each kind's time on no bet. Its tile shows this beside the kind's total, which is why the same name carries two figures on the page.
if (hasBets) {
  for (const k of kinds) k.off = shares((r) => r.kind === k.id && !betIds.has(r.col)).share;
  nobet.share = 100 - Math.round(onBets);
}
// Keeping the lights on is the widest kind, so it is shown in its two parts.
const lightsParts = [['fixes', 'Fixing defects', (r) => r.kind === 'lights' && r.fix], ['routine', 'Updates and routine upkeep', (r) => r.kind === 'lights' && !r.fix]].map(([id, name, pick]) => { const s = shares(pick); values[`kind.lights.${id}.share`] = s.share; return { id, name, share: s.share, p: s.p }; });
const grid = {};
for (const a of A.areas) { grid[a.id] = {}; for (const c of cols) { const v = pct((100 * sum(rows.filter((r) => r.area === a.id && r.col === c))) / total); grid[a.id][c] = v; if (v >= 0.5) values[`cell.${a.id}.${c}.share`] = v; } }
const pieces = [];
for (const a of A.areas) {
  for (const id of [...new Set(rows.filter((r) => r.area === a.id).map((r) => r.piece))]) {
    const mine = rows.filter((r) => r.area === a.id && r.piece === id);
    const s = { area: a.id, id, name: pieceName(a.id, id), share: pct((100 * sum(mine)) / total), days: d2(sum(mine)), prs: mine.length, fixes: mine.filter((r) => r.fix).length, fixesBy: [0, 1, 2].map((p) => mine.filter((r) => r.fix && r.period === p).length), open: d2(sum(mine.filter((r) => !r.bet && !r.said))),
      // Whether anything new is being built there, and how many people the fixes came from: counts only, never who.
      newPrs: mine.filter((r) => r.kind === 'new').length, fixers: ((by) => [by.length, Math.max(0, ...by)])(Object.values(mine.filter((r) => r.fix && r.owner !== AGENT_OWNED).reduce((n, r) => ({ ...n, [r.owner]: (n[r.owner] || 0) + 1 }), {}))) };
    pieces.push(s);
    for (const k of ['share', 'prs', 'fixes']) values[`piece.${a.id}.${id}.${k}`] = s[k];
    values[`piece.${a.id}.${id}.builderDays`] = s.days;
    // Printed beside its two counts, so it is rounded once, where it is printed.
    values[`piece.${a.id}.${id}.fixes.share`] = (100 * s.fixes) / s.prs; values[`piece.${a.id}.${id}.fixes.recent`] = s.fixesBy[2];
  }
}
pieces.sort((x, y) => y.days - x.days);

// ---- How big the pull requests are, against the ones in the team's first report. size.mjs has the rule.
const saved = new Map(readFileSync(need(join(dir, 'prs.jsonl'), 'Run fetch.mjs first.'), 'utf8').split('\n').filter(Boolean).map((l) => { const p = JSON.parse(l); return [`${p.repo}#${p.number}`, p]; }));
const rawOf = (key) => saved.get(`${cfg.repos[P.prs[key].repo]}#${P.prs[key].number}`);
const wasAt = join(dir, 'previous', 'size.json'), kept = existsSync(wasAt) ? readJson(wasAt) : null, was = kept?.v === SIZE_V ? kept : null;
// Two sets of repositories don't share an average, so a report on others starts the count again.
const first = was && sameRepos(was.repos, cfg.repos) ? was : null;
const sized = rows.map((r) => ({ ...r, raw: rawOf(r.key), mine: P.prs[r.key].mine })).filter((r) => r.raw), codeOf = linesOf(sized, cfg.start, first?.cap);
const own = sizeOf({ rows, lines: codeOf, judged: sized.filter((r) => reworkOn && isJudged(r, r.raw, cfg.end)), bets: A.bets, cfg });
writeJson(join(dir, 'size.json'), first || own);
/** How many of these count: all of them in a first report, and never more than the same code would make at the first report's size in a later one. */
const count = (list, what = 'all', bet) => (first ? countAt(list, codeOf, unitOf(first, what, bet)) : list.length);
const share1 = (list, what, bet) => (list.length ? count(list, what, bet) / list.length : 1);

// ---- What shipped: merged pull requests, builders, and pull requests per builder, by week and by period.
const monday = (d) => addDays(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const weeks = [];
// Builders are people weighted by the builder-days they put in, so nobody has to say who is part time. Full time is the
// middle of the more active half of the team: someone with a third of those days counts as a third of a builder,
// and nobody counts as more than one over the window. Someone with under a tenth of the busiest person's days does not help set it:
// on a project many people send one change to, they would be most of the list, and an hour's work would pass for full time.
const worked = new Map(); // builder -> [[day, share of it]]
for (const [key, who, day, share] of P.contrib) if (byKey.has(key)) (worked.get(who) ?? worked.set(who, []).get(who)).push([day, share]);
const between = (list, a, b) => list.reduce((s, [d, h]) => s + (d >= a && d <= b ? h : 0), 0);
const inWindow = new Map([...worked].map(([who, l]) => [who, between(l, cfg.start, cfg.end)]));
const steadiest = [...inWindow.values()].sort((x, y) => y - x).filter((h, _, l) => h >= l[0] / 10), busiest = steadiest.slice(0, Math.ceil(steadiest.length / 2));
const fullTime = (busiest[Math.floor((busiest.length - 1) / 2)] + busiest[Math.ceil((busiest.length - 1) / 2)]) / 2 || 1; // builder-days over the window
const fte = (a, b) => pct(Math.min(worked.size, [...worked].reduce((s, [who, l]) => s + between(l, a, b) * Math.min(1, fullTime / (inWindow.get(who) || 1)), 0) / ((fullTime * (diffDays(a, b) + 1)) / cfg.days)));
const people = worked.size;
// How many of them built a real part of full time. With fewer than a few, a figure per builder is one person's number.
const regulars = [...inWindow.values()].filter((h) => h >= fullTime * STEADY.of).length;
// The same test for each period, whose own page would otherwise give one or two people's number away.
const regularsIn = P.periods.map((p) => [...worked.values()].filter((l) => between(l, p.start, p.end) >= (fullTime * STEADY.of * (diffDays(p.start, p.end) + 1)) / cfg.days).length);
// The period a week's middle falls in, whose size it goes by: one week holds too few to have an average of its own.
const midPeriod = (wk) => { const d = addDays(wk, 3), i = P.periods.findIndex((p) => d >= p.start && d <= p.end); return i >= 0 ? i : d < cfg.start ? 0 : 2; };
for (let wk = monday(cfg.start); wk <= cfg.end; wk = addDays(wk, 7)) {
  const mine = rows.filter((r) => monday(r.merged) === wk);
  const builders = fte(wk, addDays(wk, 6));
  weeks.push({ start: wk, label: nice(wk), full: wk >= cfg.start && addDays(wk, 6) <= cfg.end, prs: mine.length, builders, perBuilder: builders ? pct((mine.length * share1(rows.filter((r) => r.period === midPeriod(wk)))) / builders) : 0, medianLines: median(mine.map((r) => r.lines)),
    // Who wrote them: a person with an agent, an agent on its own, a person with no agent named.
    who: [mine.filter((r) => r.withAgent && !r.byAgent).length, mine.filter((r) => r.byAgent).length, mine.filter((r) => !r.withAgent && !r.byAgent).length] });
}
// What merged for each builder counts everything, agents' own work included, for every team. `alone` says how much of it agents wrote with no person committing.
// `perBuilderWeek` is what Output is scored on. In a first report that is `real`, everything merged. `code` is lines for each builder, which says whether more merged or only smaller ones.
const shippedOf = (mine, a, b) => { const builders = fte(a, b), each = (n) => (builders ? n / builders / ((diffDays(a, b) + 1) / 7) : 0), alone = mine.filter((r) => r.byAgent).length, wks = (diffDays(a, b) + 1) / 7; return { prs: mine.length, builders, alone, aloneWeek: pct(alone / wks), perBuilderWeek: pct(each(count(mine))), real: pct(each(mine.length)), counted: count(mine), code: Math.round(each(sum(mine, (r) => codeOf.get(r.key) || 0))), newPrs: mine.filter((r) => r.kind === 'new').length, medianLines: median(mine.map((r) => r.lines)) }; };
const shipped = { weeks, periods: P.periods.map((p, i) => ({ label: p.label, ...shippedOf(rows.filter((r) => r.period === i), p.start, p.end) })), overall: shippedOf(rows, cfg.start, cfg.end) };
const fullWeeks = weeks.filter((w) => w.full);
// What the page says about size, and what the headline counts by. `held` is each count as a share of what merged: all of it, new work, and each bet's new work.
const fresh = rows.filter((r) => r.kind === 'new'), linesEach = shipped.periods.map((p) => (p.prs ? sum(rows.filter((r) => r.period === shipped.periods.indexOf(p)), (r) => codeOf.get(r.key) || 0) / p.prs : 0));
const size = { own: first || own, first: first ? { from: first.from, to: first.to, lines: Math.round(unitOf(first, 'all')) } : null, lines: own.all[1] ? Math.round(sum(rows, (r) => codeOf.get(r.key) || 0) / own.all[1]) : 0, each: linesEach.map(Math.round), reset: Boolean(was && !first),
  held: { all: share1(rows), new: share1(fresh, 'new'), bets: Object.fromEntries(A.bets.map((b) => [b.id, share1(fresh.filter((r) => r.col === b.id), 'new', b)])) } };
size.smaller = Boolean(first) && 1 - size.held.all >= APART;
// How each week's builder time split by kind of work, a pull request counting in the week it merged.
for (const w of fullWeeks) { const l = rows.filter((r) => monday(r.merged) === w.start); const t = sum(l) || 1; w.kinds = Object.fromEntries(kinds.map((k) => [k.id, pct((100 * sum(l.filter((r) => r.kind === k.id))) / t)])); }
shipped.overall.weekLow = Math.min(...fullWeeks.map((w) => w.perBuilder));
shipped.overall.weekHigh = Math.max(...fullWeeks.map((w) => w.perBuilder));
values.builders = shipped.overall.builders; values.people = people;
if (hasBets) { values['bets.share'] = onBets; values['nobet.share'] = nobet.share; }
const mergedShare = (f) => [null, 0, 1, 2].map((p) => { const l = rows.filter((r) => p === null || r.period === p); return l.length ? (100 * l.filter(f).length) / l.length : 0; }); // Kept whole, so the page rounds it once and it matches the same share under Output.
if (hasBets) { for (const c of columns) c.merged = mergedShare((r) => r.col === c.id); nobet.merged = mergedShare((r) => !betIds.has(r.col)); }
const verdict = (c, want) => against(c.share, want);
// The split the founder wants, asked for before they saw any of this.
const ideal = ideals(dir, A);
if (ideal) { for (const [id, v] of Object.entries(ideal.bets)) values[`ideal.${id}.share`] = v; if (ideal.none != null) values['ideal.none.share'] = ideal.none; }
for (const k of ['prs', 'builders', 'perBuilderWeek', 'newPrs', 'medianLines']) { values[`shipped.${k}`] = shipped.overall[k]; shipped.periods.forEach((p, i) => { values[`shipped.p${i + 1}.${k}`] = p[k]; }); }

// ---- Agents on their own: pull requests no person committed to. People's builder time above does not hold this work,
// beyond its owner's share of the day each one merged, so it is counted beside it.
const solo = rows.filter((r) => r.byAgent);
/** Agents alone wrote at least a quarter of these, and three or more. */
const MANY = (l) => { const n = l.filter((r) => r.byAgent).length; return n >= 3 && n * 4 >= l.length; };
const tally = (list, f) => [...list.reduce((m, r) => m.set(f(r), (m.get(f(r)) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
const paired = rows.filter((r) => r.withAgent).length;
const agents = { prs: solo.length, prShare: (100 * solo.length) / rows.length, withPerson: paired, withPersonShare: (100 * paired) / rows.length, hours: sum(solo, (r) => r.agentHours), alongside: sum(rows.filter((r) => !r.byAgent), (r) => r.agentHours),
  onBets: solo.length && hasBets ? (100 * solo.filter((r) => betIds.has(r.col)).length) / solo.length : null, kinds: tally(solo, (r) => r.kind).map(([k, n]) => [KINDS[k], n]), areas: tally(solo, (r) => r.area).map(([a, n]) => [areaName[a], n]) };
values['agents.withPerson.share'] = agents.withPersonShare; values['agents.prs'] = agents.prs; values['agents.prs.share'] = agents.prShare; values['agents.hours'] = agents.hours;

// ---- Where pull requests wait, and how many are open at once, when reviews.mjs has run.
let waiting = null;
if (existsSync(join(dir, 'reviews.json'))) {
  const raw = new Map(readFileSync(need(join(dir, 'prs.jsonl'), 'Run fetch.mjs first.'), 'utf8').split('\n').filter(Boolean).map((l) => { const p = JSON.parse(l); return [`${p.repo}#${p.number}`, p]; }));
  const of = (key) => raw.get(`${cfg.repos[P.prs[key].repo]}#${P.prs[key].number}`);
  waiting = waits({ rows, R: readJson(join(dir, 'reviews.json')), cfg, periods: P.periods, builders: shipped.periods.map((p) => p.builders), weeks: fullWeeks.map((x) => x.start),
    merged: new Map(rows.map((r) => [r.key, of(r.key).mergedAt])), dates: new Map(rows.map((r) => [r.key, of(r.key).commits.flatMap((c) => c[2].slice(0, 1).map((a) => a[3]))])) });
  for (const s of waiting.stages) { values[`wait.${s.id}.share`] = s.share; values[`wait.${s.id}.waited`] = s.slow; }
  if (waiting.stages.length) values['ready.waited'] = waiting.total.slow;
  values.openPerBuilder = waiting.open.perBuilder;
  waiting.open.p.forEach((v, i) => { values[`open.p${i + 1}.openPerBuilder`] = v; });
  // The same weeks as the other measures of what shipped.
  waiting.open.weeks = weeks.filter((w) => w.full).map((w) => { const l = waiting.open.days.filter((x) => monday(x.d) === w.start); return pct(sum(l, (x) => x.open) / (l.length || 1)); });
  delete waiting.open.days;
}

const B = benchmarks(dir, cfg.repos);

// ---- The stages at the top of the report, over the whole window and in each period. stages.mjs has the rules.
let line = null, unread = 0, clear = null;
if (B.line) {
  const { plans, bad: wrong } = readPlans(join(dir, 'plans.tsv'));
  if (wrong.length) failAll(wrong, 'plans.tsv');
  clear = readClear(dir, cfg.end);
  if (clear.bad.length) failAll(clear.bad, 'plans-read.tsv');
  const repairs = readRepairs(join(dir, 'repairs.tsv'));
  const all = readFileSync(need(join(dir, 'prs.jsonl'), 'Run fetch.mjs first.'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)), at = new Map(cfg.repos.map((r, i) => [r, i]));
  const named = new Map(all.map((p) => [`${p.repo}#${p.number}`, p])), raw = new Map(rows.map((r) => [r.key, named.get(`${cfg.repos[P.prs[r.key].repo]}#${P.prs[r.key].number}`)]).filter(([, p]) => p));
  const keyed = new Map([...raw].map(([key, p]) => [`${p.repo}#${p.number}`, key]));
  line = measure({ sized: first ? (list) => count(list, 'test') : null, rows, contrib: P.contrib, raw, all: all.filter((p) => at.has(p.repo)).map((p) => [keyed.get(`${p.repo}#${p.number}`) || `${p.repo}#${p.number}`, p]), R: existsSync(join(dir, 'reviews.json')) ? readJson(join(dir, 'reviews.json')) : null, rework: R.prs || null, repairs, plans, clear, periods: P.periods, start: cfg.start, end: cfg.end,
    betIds, shipped, weeks: fullWeeks.map((w) => w.start), lookback: RECENT_DAYS });
  // The fixes nobody has read yet, for repairs.tsv: until each is read, all of them count.
  if (line.unread.length) writeFileSync(join(dir, 'fixes-to-read.txt'), await toRead({ pairs: line.unread, prs: P.prs, repos: cfg.repos, from: cfg.from, dir,
    words: (k) => ({ title: raw.get(k)?.title || '', body: String(raw.get(k)?.body || '').replace(/<!--[\s\S]*?(-->|$)/g, ' ').replace(HTML, ' ').replace(/\s+/g, ' ').trim() }) }));
  unread = line.unread.length; delete line.unread;
}
const atSome = (levels, off) => Object.values(levels || {}).some((l) => l && off(l)); // whether any company stage would mark it

// ---- Findings: the things worth saying, with the sentence the report prints and the pull requests behind it.
const top = (pick, n = 8) => rows.filter(pick).sort((a, b) => b.days - a.days).slice(0, n).map((r) => r.key);
const findings = [];
const noisy = [];
// A change in a bet is firm when it also shows in the time the strategy, the founder or a project put there. When it shows only with the pieces the
// agent sorted under the bet by its own judgement, another run could sort those pieces differently and see no change, so it can't lead the report.
const sortedHere = (r) => { const p = tied.get(pieceOf(r)); return Boolean(p?.because) && !answered.has(pieceOf(r)) && (r.bet ? p.bet === r.bet : r.said === 'OUTSIDE' && p.bet === 'OUTSIDE'); };
const namedChange = (id) => { const at = (q) => (perTotal[q] ? (100 * sum(rows.filter((r) => r.col === id && r.period === q && !sortedHere(r)))) / perTotal[q] : 0); return at(2) - at(0); };
const restsOnSorting = (x) => { const change = x.p[2] - x.p[0], named = namedChange(x.id); return Math.sign(named) !== Math.sign(change) || Math.abs(named) < Math.abs(change) / 2; };
const sorted = hasBets ? columns.filter((x) => !['LIGHTS', 'PLATFORM', 'REWORK', 'NONE'].includes(x.id) && Math.abs(x.p[2] - x.p[0]) >= 5 && restsOnSorting(x)).map((x) => x.id) : [];
const add = (f) => findings.push(f);
const about = (x) => (x.confidence === 'likely' ? 'about ' : ''); // a number that could move a little is said that way
const lastN = `the last ${span} days`;
const firstN = `the first ${span}`;
for (const [what, list] of [['area', areas], ['col', columns], ['kind', kinds]]) {
  for (const x of list) {
    if (what === 'col' && (!hasBets || ['LIGHTS', 'PLATFORM', 'REWORK'].includes(x.id))) continue; // the kinds say the same thing for all work
    const change = x.p[2] - x.p[0];
    if (Math.abs(change) < 5 || Math.max(x.p[0], x.p[2]) < 8) continue;
    const up = change > 0;
    // A bet that grew is a question only where nobody said how much time it should get. A part that grew because of a bet is that bet's work.
    if (up && what === 'col' && ideal?.bets?.[x.id] != null) continue;
    if (up && what === 'area' && hasBets) { const on = (q) => (100 * sum(rows.filter((r) => r.area === x.id && r.period === q && betIds.has(r.col)))) / (perTotal[q] || 1); if ((on(2) - on(0)) * 2 > change) continue; }
    const subject = what === 'col' && x.id === 'NONE' ? 'New work not tied to any bet' : what === 'col' && x.id === 'OUTSIDE' ? 'Work outside the strategy' : x.name;
    const f = { id: `${up ? 'grew' : 'shrank'}.${x.id}`, type: up ? 'grew' : 'shrank', on: what, subject: x.id, confidence: x.id === 'rework' && x.confidence !== 'noise' ? 'label' : x.confidence, big: `${what}.${x.id}.p3`, trend: x.p,
      lead: `of ${lastN} went on ${what === 'col' && x.id === 'NONE' ? 'new work on no bet' : what === 'col' && x.id === 'OUTSIDE' ? 'work outside the strategy' : x.name}, ${up ? 'up' : 'down'} from ${about(x)}${show('p1', x.p[0])} in ${firstN}`,
      text: `${subject} took ${about(x)}${show('p3', x.p[2])} of ${lastN}, ${up ? 'up' : 'down'} from ${about(x)}${show('p1', x.p[0])} in ${firstN}.`,
      prs: top((r) => r.period === (up ? 2 : 0) && (what === 'area' ? r.area === x.id : what === 'col' ? r.col === x.id : r.kind === x.id)) };
    if (what === 'col' && sorted.includes(x.id)) { f.sorted = true; f.text += ' This rests on your sorting: keep it off the cards.'; }
    (x.confidence === 'noise' ? noisy : findings).push(f);
  }
}
const col = (id) => columns.find((c) => c.id === id);
if (hasBets && col('NONE').share >= 5) add({ id: 'loose', type: 'loose', on: 'col', subject: 'NONE', confidence: 'solid', big: 'col.NONE.share', trend: col('NONE').p, lead: 'of builder time was new work that could not be tied to any bet', text: `${show('share', col('NONE').share)} of builder time was new work that could not be tied to any bet.`, prs: top((r) => r.col === 'NONE') });
// Each of the biggest pieces placed outside the strategy is a decision of its own. With no piece big enough, there is one finding for all of it.
const apart = pieces.map((p) => ({ ...p, out: (100 * sum(rows.filter((r) => r.area === p.area && r.piece === p.id && r.col === 'OUTSIDE'))) / total })).filter((p) => p.id !== 'OTHER' && p.out >= 2).sort((x, y) => y.out - x.out);
// Whether something should be a bet is a question about building it. Upkeep and platform work have targets and cards of their own.
const mostlyNew = (p) => { const l = rows.filter((r) => r.area === p.area && r.piece === p.id && r.col === 'OUTSIDE'); return sum(l.filter((r) => r.kind === 'new')) * 2 >= sum(l); };
// Stopping is no choice for a piece people already use: when nearly all of its work is fixes, the question is why it keeps breaking.
const out = apart.filter((p) => !(p.prs >= 5 && p.fixes >= 0.75 * p.prs) && mostlyNew(p)).slice(0, 4);
for (const p of out) { values[`piece.${p.area}.${p.id}.outside.share`] = pct(p.out); add({ id: `outside.${p.area}.${p.id}`, type: 'outside', confidence: 'solid', big: `piece.${p.area}.${p.id}.outside.share`, time: pct(p.out), on: 'area', subject: p.area, lead: `of builder time went on ${p.name}, which sits outside the strategy`, text: `${show('share', p.out)} of builder time went on ${p.name}, which sits outside the strategy.`, prs: top((r) => r.area === p.area && r.piece === p.id && r.col === 'OUTSIDE') }); }
if (!apart.length && col('OUTSIDE')?.share >= 3) add({ id: 'outside', type: 'outside', on: 'col', subject: 'OUTSIDE', confidence: 'solid', big: 'col.OUTSIDE.share', trend: col('OUTSIDE').p, lead: 'of builder time went to work that sits outside the strategy', text: `${show('share', col('OUTSIDE').share)} of builder time went to work that sits outside the strategy.`, prs: top((r) => r.col === 'OUTSIDE') });
const kind = (id) => kinds.find((k) => k.id === id);
if (kind('lights').p[2] >= 10) add({ id: 'lights', type: 'lights', on: 'kind', subject: 'lights', confidence: 'solid', big: 'kind.lights.p3', trend: kind('lights').p, lead: `of ${lastN} went on keeping the lights on: fixes, updates and repairs to what is already shipped`, text: `${show('p3', kind('lights').p[2])} of ${lastN} went on keeping the lights on: fixes, updates and repairs to what is already shipped.`, prs: top((r) => r.kind === 'lights' && r.period === 2) });
const fixRate = rows.filter((r) => r.fix).length / rows.length;
const when = (p) => `${p.fixes} of ${p.prs}, ${p.fixesBy[2] || 'none'} of them in ${lastN}`;
// Most of a piece's fixes merging on one day is a clean-up somebody did, and not something that keeps breaking.
const sweep = (p) => { const by = {}; for (const r of rows) if (r.fix && r.area === p.area && r.piece === p.id) by[r.merged] = (by[r.merged] || 0) + 1; return Math.max(0, ...Object.values(by)) * 2 > p.fixes; };
// With enough parts, some have more fixes than usual by luck alone, so the count has to be one that luck would give less than 1 time in 100. A fix copied to an older version isn't another fix.
const tail = (k, n, p) => { let t = p >= 1 ? 1 : (1 - p) ** n, over = 1 - (k > 0 ? t : 0); for (let i = 1; i < k; i++) { t *= ((n - i + 1) / i) * (p / (1 - p)); over -= t; } return over; };
const oneFix = rows.filter((r) => !/\b(back-?port|cherry-?pick)/i.test(P.prs[r.key]?.title || '')), usualRate = oneFix.filter((r) => r.fix).length / (oneFix.length || 1);
const unusual = (p) => { const l = oneFix.filter((r) => r.area === p.area && r.piece === p.id), f = l.filter((r) => r.fix), late = f.filter((r) => r.period === 2).length; return f.length >= 6 && late >= 2 && late * 3 > f.length / 2 && tail(f.length, l.length, usualRate) < 0.01; };
for (const p of pieces) if (p.id !== 'OTHER' && unusual(p) && !sweep(p) && p.share >= 1 && p.fixes / p.prs >= Math.max(0.15, 1.5 * fixRate)) add({ id: `repeat.${p.area}.${p.id}`, type: 'repeat', confidence: 'solid', big: `piece.${p.area}.${p.id}.fixes.share`, time: (100 * rows.filter((r) => r.area === p.area && r.piece === p.id && r.fix).reduce((t, r) => t + r.days, 0)) / total, on: 'area', subject: p.area, meter: [p.fixes, p.prs], lead: `of the pull requests on ${p.name} were fixes to it: ${when(p)}`, text: `${show('share', values[`piece.${p.area}.${p.id}.fixes.share`])} of the pull requests on ${p.name} were fixes to it: ${when(p)}.`, prs: top((r) => r.area === p.area && r.piece === p.id && r.fix) });
const ranked = columns.filter((c) => betIds.has(c.id) && !c.gate);
ranked.forEach((hi, i) => {
  // A bet that got the time the founder wants for it, even when that is none, is not short of anything.
  if (ideal?.bets[hi.id] != null && verdict(hi, ideal.bets[hi.id]) !== 'low') return;
  // Nor is one that agents did much of, which its time doesn't show.
  if (ideal?.bets[hi.id] == null && hi.merged[0] >= 5 && hi.merged[0] > hi.share && MANY(rows.filter((r) => r.col === hi.id))) return;
  if (hi.share < 5) add({ id: `thin.${hi.id}`, type: 'thin', confidence: hi.hi < 5 ? 'solid' : 'likely', big: `col.${hi.id}.share`, trend: hi.p, on: 'col', subject: hi.id, lead: `of builder time went on ${hi.name}`, text: `${hi.name} got ${show('share', hi.share)} of builder time.`, prs: top((r) => r.col === hi.id) });
  // The order of the list says what matters most only where nobody said how much time each bet should get.
  const lo = !Object.keys(ideal?.bets || {}).length && hi.share >= 5 && ranked.slice(i + 1).filter((x) => x.share - hi.share >= 5 && x.share >= 1.5 * hi.share).sort((a, b) => b.share - a.share)[0];
  if (lo) add({ id: `order.${hi.id}.${lo.id}`, type: 'order', confidence: hi.hi < lo.lo ? 'solid' : 'likely', big: `col.${hi.id}.share`, trend: hi.p, on: 'col', subject: hi.id, lead: `of builder time went on ${hi.name}, which is listed ahead of ${lo.name} at ${show('share', lo.share)}`, text: `${hi.name} is listed ahead of ${lo.name}, but got ${show('share', hi.share)} of builder time against ${show('share', lo.share)}.`, prs: top((r) => r.col === lo.id) });
});
// A bet away from the share the founder wants it to get.
for (const c of columns) { const want = ideal?.bets[c.id]; if (want == null || !['low', 'high'].includes(verdict(c, want))) continue;
  // One that took too much early on and is back where the founder wants it needs nothing.
  if (verdict(c, want) === 'high' && c.p[2] <= want) continue;
  add({ id: `ideal.${c.id}`, type: 'ideal', confidence: 'solid', big: `col.${c.id}.share`, trend: c.p, on: 'col', subject: c.id, lead: `of builder time went on ${c.name}, against the ${show('share', want)} the founder wants`, text: `${c.name} got ${show('share', c.share)} of builder time. The founder's ideal is ${show('share', want)}.`, prs: top((r) => r.col === c.id) }); }
// How the time was shared out, for the founder to hold against the split they want: across the bets when they gave none or, with no bets named, across the biggest pieces.
const biggest = hasBets ? [] : pieces.filter((p) => p.id !== 'OTHER' && p.share >= 1).slice(0, 5);
if (biggest.length >= 3) { const [p] = biggest;
  add({ id: 'spread', type: 'spread', confidence: 'solid', big: `piece.${p.area}.${p.id}.share`, on: 'area', subject: p.area, parts: biggest.map((x) => [x.name, x.share]), lead: `of builder time went on ${p.name}, the most of any one piece of work`,
    text: `${p.name} took ${show('share', p.share)} of builder time, the most of any one piece of work. The ${biggest.length} biggest pieces took ${show('share', biggest.reduce((s, x) => s + x.share, 0))} between them.`, prs: top((r) => r.area === p.area && r.piece === p.id) }); }
if (hasBets && !Object.keys(ideal?.bets || {}).length) { const got = columns.filter((c) => betIds.has(c.id) && c.share >= 1); const most = [...got].filter((c) => !c.gate).sort((a, b) => b.share - a.share)[0];
  if (most && got.length >= 2) { const [bets, gates] = [got.filter((c) => !c.gate).length, got.filter((c) => c.gate).length]; const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    add({ id: 'spread', type: 'spread', confidence: 'solid', big: `col.${most.id}.share`, on: 'split', subject: most.id, lead: `of builder time is the most any one bet got: ${most.name}`,
      text: `Builder time was shared across ${s(bets, 'bet')}${gates ? `, ${s(gates, 'must-do')}` : ''} and work on no bet. The most any one bet got was ${show('share', most.share)}, and ${show('share', nobet.share)} went on no bet.`, prs: [] }); } }
if (reworkOn) { const k = kind('rework'); add({ id: 'rework', type: 'rework', confidence: 'label', big: 'kind.rework.share', trend: k.p, on: 'kind', subject: 'rework', lead: `of builder time went on rework: fixes that mostly rewrote lines merged in the ${RECENT_DAYS} days before`, text: `${show('share', k.share)} of builder time went on rework: fixes that mostly rewrote lines merged in the ${RECENT_DAYS} days before.${rewritten ? ` Of all the lines the team changed, ${show('share', rewritten.share)} replaced or fixed a line that recent.` : ''}`, prs: top((r) => r.kind === 'rework') });
  // The parts of the product with the most of it, one finding each, so a card can say where to plan better.
  const by = new Map();
  for (const r of rows) if (r.kind === 'rework' && r.piece !== 'OTHER') by.set(`${r.area}.${r.piece}`, [...(by.get(`${r.area}.${r.piece}`) || []), r]);
  for (const [id, mine] of [...by].map(([id, l]) => [id, l, sum(l)]).sort((x, y) => y[2] - x[2]).slice(0, 4)) { const share = pct((100 * sum(mine)) / total); if (share < 1 || mine.length < 3) continue;
    const [area, piece] = id.split('.'); values[`piece.${id}.rework.share`] = share;
    add({ id: `rework.${id}`, type: 'rework', confidence: 'label', big: `piece.${id}.rework.share`, time: share, on: 'area', subject: area, lead: `of builder time went on rework in ${pieceName(area, piece)}`, text: `${show('share', share)} of builder time went on rework in ${pieceName(area, piece)}, across ${mine.length} pull requests.`, prs: top((r) => r.kind === 'rework' && r.area === area && r.piece === piece) }); } }
{ const [a, c] = [shipped.periods[0], shipped.periods[2]]; const move = a.perBuilderWeek ? (c.perBuilderWeek - a.perBuilderWeek) / a.perBuilderWeek : 0;
  add({ id: 'shipped', type: 'shipped', confidence: 'count', big: 'shipped.perBuilderWeek', trend: shipped.periods.map((p) => p.perBuilderWeek), lead: 'pull requests per builder per week',
    text: `${shipped.overall.builders === people ? `${people} builders` : `${people} people, counting as ${show('builders', shipped.overall.builders)} full-time builders by the days they built,`} merged ${show('prs', shipped.overall.prs)} pull requests in ${cfg.days} days: ${show('perBuilderWeek', shipped.overall.perBuilderWeek)} a week for each builder${size.smaller ? ', counted at the size they had in the first report' : ''}, ${Math.abs(move) < 0.1 ? 'steady across the window' : `${move > 0 ? 'up' : 'down'} from ${show('perBuilderWeek', a.perBuilderWeek)} in ${firstN} days to ${show('perBuilderWeek', c.perBuilderWeek)} in the last`}.`, prs: [] }); }

// A stage of the wait is a finding whatever its length. The digest says at which company stages it is healthy.
const WAITED = { review: 'waiting for a first review', approve: 'in review, before anyone approved it', merge: 'approved and not merged yet' };
for (const s of waiting?.stages || []) if (s.share >= 10 || atSome(B.waits?.limits, (l) => Math.round(s.slow) > l[s.id][1])) add({ id: `wait.${s.id}`, type: s.id, on: 'wait', subject: s.id, confidence: 'count', big: `wait.${s.id}.share`, lead: `of the time from ready to merged was spent ${WAITED[s.id]}. ${saysSlow(s.slow)}`,
  text: `${show('share', s.share)} of the time from ready to merged, nights and weekends included, was spent ${WAITED[s.id]}. ${saysSlow(s.slow)}.`, prs: s.prs });
{ const [a, , c] = waiting?.open.p || [0, 0, 0]; const [m, n] = [shipped.periods[0].perBuilderWeek, shipped.periods[2].perBuilderWeek];
  // More open and no more merged: work is piling up and not moving faster.
  // What is open is not split by who wrote it, so with much of it by agents alone the two can't be compared.
  // The count for each builder also rises when builders leave, so the pile itself has to have grown.
  const [was, is] = [a * shipped.periods[0].builders, c * shipped.periods[2].builders];
  if (!MANY(rows) && a > 0 && c >= 2 && c >= 1.25 * a && is >= 1.25 * was && n <= 1.1 * m) add({ id: 'pile', type: 'pile', on: 'open', subject: 'open', confidence: 'count', big: 'open.p3.openPerBuilder', lead: `pull requests open at once for each builder in ${lastN}, up from ${show('openPerBuilder', a)} in ${firstN}, with no more of them merged`,
    text: `Each builder had ${show('openPerBuilder', c)} pull requests open at once in ${lastN}, up from ${show('openPerBuilder', a)} in ${firstN}, and merged ${show('perBuilderWeek', n)} a week against ${show('perBuilderWeek', m)}.`, prs: [] }); }

// Whatever the page can mark as off for some stage has a finding, so a card can always say what to do about it.
const KIND_LEAD = { new: 'of builder time went on new work', invest: 'of builder time went on platform investment', lights: 'of builder time went on keeping the lights on' };
for (const [id, lead] of Object.entries(KIND_LEAD)) { const k = kind(id);
  if (findings.some((f) => f.id === id) || !atSome(B.kinds?.healthy, (l) => l[id] && (k.hi < l[id][0] || k.lo > l[id][1]))) continue;
  add({ id, type: id, on: 'kind', subject: id, confidence: 'solid', big: `kind.${id}.share`, trend: k.p, lead, text: `${show('share', k.share)} ${lead}.`, prs: top((r) => r.kind === id) }); }
if (B.size && shipped.overall.medianLines > B.size.limit) add({ id: 'size', type: 'size', on: 'shipped', subject: 'shipped', confidence: 'count', big: 'shipped.medianLines', lead: `lines in the median pull request, over the ${B.size.limit} people can review well at a time`,
  text: `The median pull request was ${show('medianLines', shipped.overall.medianLines)} lines, over the ${B.size.limit} people can review well at a time.`, prs: [] });
// How far the team's merges per builder are from the named company's, when they are well short of it.
{ const [ours, theirs] = [shipped.overall.perBuilderWeek, B.peer?.perBuilderWeek]; const times = Math.floor(theirs / ours);
  if (times >= 2) add({ id: 'room', type: 'room', on: 'shipped', subject: 'shipped', confidence: 'count', big: 'shipped.perBuilderWeek', lead: `pull requests merged per builder a week. ${B.peer.name} merges ${theirs}, over ${times} times as many`,
    text: `Each builder merged ${show('perBuilderWeek', ours)} pull requests a week. ${B.peer.name} merges ${theirs}, over ${times} times as many.`, prs: [] });
  // With nobody to compare with, a rate that needs action at some stage still gets a finding.
  else if (atSome(B.merged?.limits, (l) => ours < l[1])) add({ id: 'room', type: 'room', on: 'shipped', subject: 'shipped', confidence: 'count', big: 'shipped.perBuilderWeek', lead: 'pull requests merged per builder a week',
    text: `Each builder merged ${show('perBuilderWeek', ours)} pull requests a week.`, prs: [] }); }

// ---- For the founder: what was counted toward each bet because the strategy names it, and the work nobody could tie to one.
// A bet they give a piece takes all of its work on no bet, so that is what they are shown, whatever kind of work it is.
const { hide } = teammates(dir, A, Object.values(P.prs).map((p) => p.title));
const ties = pieces.filter((p) => tied.has(`${p.area}.${p.id}`) && !answered.has(`${p.area}.${p.id}`) && p.share >= 1).map((p) => ({ target: `${p.area}.${p.id}`, name: `${areaName[p.area]}: ${p.name}`, share: p.share, ...tied.get(`${p.area}.${p.id}`) }));
const ask = !hasBets ? [] : pieces.filter((p) => p.open >= 0.01 * total && !answered.has(`${p.area}.${p.id}`) && tied.get(`${p.area}.${p.id}`)?.bet !== 'OUTSIDE').sort((a, b) => b.open - a.open).map((p) => {
  const mine = rows.filter((r) => r.area === p.area && r.piece === p.id && !r.bet && !r.said).sort((a, b) => b.days - a.days);
  const byKind = Object.keys(KINDS).map((k) => [k, sum(mine.filter((r) => r.kind === k))]).filter(([, d]) => d >= 0.1).sort((a, b) => b[1] - a[1]);
  return { target: `${p.area}.${p.id}`, name: `${areaName[p.area]}: ${p.name}`, days: p.open, share: pct((100 * p.open) / total), kinds: byKind, titles: mine.slice(0, 3).map((r) => hide(P.prs[r.key].title)) };
});

// With placing by project on: each piece of work the tracker ties together, where its time sits now, and whether the agent has placed it.
const projects = !byProject || !hasBets ? [] : [...groups.entries()].filter(([id, g]) => P.groups[id]?.planned && g.length >= 2).map(([id, g]) => {
  const t = new Map();
  for (const r of g) t.set(colName(r.col), (t.get(colName(r.col)) || 0) + r.days);
  const mine = sum(g), a = answers.find((x) => x.target === id);
  return { id, title: hide(P.groups[id].title), share: pct((100 * mine) / total), prs: g.length, now: [...t.entries()].sort((x, y) => y[1] - x[1]).map(([c, v]) => [c, pct((100 * v) / (mine || 1))]), placed: a ? colName(a.value) : null };
}).sort((x, y) => y.share - x.share);
// The agent is asked about the ones big enough to move a share: half a percent of the time or more, and forty at most.
const toPlace = projects.filter((g) => g.share >= 0.5).slice(0, 40);
const rewrittenLimits = B.kinds?.rewritten?.limits || null;
const saysPair = (x) => `"${x.by}" ${x.own ? `replaced ${x.lines.toLocaleString('en-US')} of its own lines` : `replaced ${x.lines.toLocaleString('en-US')} lines of "${x.of}"`} ${x.days < 1 ? 'the day they merged' : `${x.days} day${x.days === 1 ? '' : 's'} after they merged`} (pull request ${x.pr})`;

// ---- How often a second labelling pass, where there is one, lands a pull request in the same place.
let agreement = null;
{ const both = rows.filter((r) => second.has(r.key));
  if (both.length >= 30) {
    const same = (f) => Math.round((100 * both.filter((r) => f(labels.get(r.key)) === f(second.get(r.key))).length) / both.length);
    // Not the bet: a piece tied to a bet settles it for both labellers, so they would agree whatever they thought.
    agreement = { prs: both.length, area: same((l) => l.area), kind: same((l) => LABEL_KINDS[l.kind]) };
  } }

// How much of the time sits on a bet because the agent judged what the work was for, and neither the strategy nor the founder said so.
const judged = pct((100 * sum(rows.filter((r) => { const p = tied.get(pieceOf(r)); return r.bet && p?.bet === r.bet && p.because && !answered.has(pieceOf(r)); }))) / total);
// Against the last report's parts of the product, when the run folder keeps them: a part that is gone can't be compared.
const partsOf = (X) => X.areas.flatMap((a) => [[a.id, a.name], ...(a.pieces || []).map((p) => [`${a.id}.${p.id}`, `${a.name}: ${p.name}`])]);
const before = existsSync(join(dir, 'previous', 'areas.json')) ? readJson(join(dir, 'previous', 'areas.json')) : null;
const parts = before?.areas ? (() => { const now = new Set(partsOf(A).map(([id]) => id)), then = partsOf(before), was = new Set(then.map(([id]) => id)); return { kept: then.filter(([id]) => now.has(id)).length, added: partsOf(A).filter(([id]) => !was.has(id)).length, gone: then.filter(([id]) => !now.has(id)).map(([, name]) => name) }; })() : null;
// The big moves and rebuilds settled as a whole, with what each came to.
const settled = [...jobs].map(([id, j]) => { const mine = rows.filter((r) => labels.get(r.key).job === id); return { name: j.name, kind: LABEL_KINDS[j.kind], because: j.because, prs: mine.length, share: pct((100 * sum(mine)) / total) }; });
const saysJob = (j) => `${j.name}: ${j.prs} pull request${j.prs === 1 ? '' : 's'}, ${Math.round(j.share)}% of builder time, all counted as ${KINDS[j.kind].toLowerCase()}`;
const meta = { ...(settled.length && { jobs: settled }), parts, agreement, judged, repos: cfg.repos, madeUp: cfg.madeUp || undefined, start: cfg.start, end: cfg.end, days: cfg.days, span, lookback: RECENT_DAYS, periods: P.periods.map((p) => p.label), prs: rows.length, builders: shipped.overall.builders, people, steady: regulars, steadyBy: regularsIn, reviewed: waiting ? pct((100 * waiting.reviewed) / rows.length) : null, onBets, builderDays: pct(total), rework: reworkOn, byProject, tickets: Math.round((100 * rows.filter((r) => r.planned).length) / rows.length), ignored: P.ignored, left: { depBots: P.counts.depBots, rollups: P.counts.rollups, noPerson: P.counts.noPerson }, byAgent: P.counts.byAgent, answered: answered.size };
// What replaced what: for the rework that counts, whose recent lines went, biggest first. Work the tracker ties to a project goes by the
// project's name, and the rest by the pull request's title, so the list reads the same with a tracker or without one.
if (rewritten) {
  // A project is named by its title, without a tag in brackets at the end or the sentence after a colon.
  const short = (t) => { const whole = t.replace(/\s*\[[^\]]*\]$/, '').replace(/^(?:feat|fix|chore|docs|test|perf|refactor|build|ci|style|revert)(?:\([^)]*\))?!?:\s*(.)/i, (_, c) => c.toUpperCase()), head = whole.split(': ')[0]; return head.length >= 12 ? head : whole; };
  const named = (key) => { const p = P.prs[key], g = p?.group && P.groups[p.group]?.planned ? P.groups[p.group] : null; return g ? { id: `g:${p.group}`, name: short(hide(g.title)) } : { id: `p:${key}`, name: hide(p?.title || '') }; };
  const pairsOf = (list) => { const pairs = new Map();
    for (const r of list) if (COUNTED.includes(r.part)) for (const [from, lines] of R.prs[r.key][4] || []) { if (!P.prs[from]) continue;
      const [a, b] = [named(r.key), named(from)], id = `${a.id}>${b.id}`, x = pairs.get(id) || pairs.set(id, { id, by: a.name, of: b.name, was: from, own: a.id === b.id, lines: 0, top: 0 }).get(id);
      x.lines += lines; if (lines > x.top) Object.assign(x, { top: lines, pr: r.key, was: from, area: r.area, on: P.prs[r.key].merged, days: diffDays(P.prs[from].merged, P.prs[r.key].merged) }); }
    // One line for each thing that did the replacing: its biggest.
    return [...pairs.values()].filter((x) => x.lines >= 100).sort((x, y) => y.lines - x.lines).filter((x, i, l) => l.findIndex((y) => y.id.split('>')[0] === x.id.split('>')[0]) === i).map(({ top, ...x }) => x); };
  rewritten.biggest = pairsOf(rows).slice(0, 5);
  // And the biggest in each part of the product in the last period, which is what a flag there goes by.
  rewritten.latest = A.areas.map((a) => pairsOf(rows.filter((r) => r.area === a.id && r.period === 2))[0]).filter(Boolean);
}
const N = { meta, size, bets: A.bets, cols, areas, columns, nobet, kinds, rewritten, lightsParts, agents, grid, pieces, shipped, waiting, line, findings, noisy, sorted, ask, values,
  // Each row ends with its lines removed, how many of those were recent, its lines changed and added, and what it did to the recent ones.
  rows: rows.map((r) => [r.key, r.area, r.piece, r.col, r.kind, +r.days.toFixed(4), r.fix ? 1 : 0, ...(R.prs?.[r.key] || [0, 0, 0, 0]).slice(0, 4), r.part || '', r.half]) };
// Which causes the team's own data points to, for the cards and for whoever writes them. causes.mjs has the rules.
const stage = said(dir).stage;
N.evidence = evidence(N, P.prs, { ideal, against: verdict, waitLimits: B.waits?.limits?.[stage] || null });
writeJson(join(dir, 'numbers.json'), N);
const ADVICE = readJson(new URL('../advice.json', import.meta.url));
const causeName = Object.fromEntries(Object.values(ADVICE).flatMap((a) => [...(a?.causes || []), ...Object.values(a || {}).flatMap((x) => x?.causes || [])]).filter((c) => c[3]).map((c) => [c[3], c[0]]));
const live = new Set([...findings.map((f) => f.id), ...findings.filter((f) => ['thin', 'ideal', 'shrank'].includes(f.type) && f.on === 'col').map((f) => `short.${f.subject}`), ...(findings.some((f) => f.type === 'loose') ? Object.keys(N.evidence).filter((k) => k.startsWith('loose.')) : [])]);
const seen = Object.entries(N.evidence).filter(([key]) => live.has(key)).flatMap(([key, tests]) => Object.entries(tests).filter(([, v]) => v).map(([t, v]) => `- \`${key}\` ${EASING.has(t) ? 'may need less than it looks' : 'more likely'}: ${causeName[t] || t}. ${sentence(ADVICE.tests, t, v)}`));

// ---- The same, as a page an agent reads before writing the story.
const limits = B.waits?.limits;
// What the main page cannot score for this team.
const MAIN = mainPage(meta, waiting), some = (n, one, many) => (n === 1 ? `one ${one}` : `${n} ${many}`);
const row = (x, name) => `| ${x.id} | ${x.name} | ${show('share', x.share)} (${show('lo', x.lo)}–${show('hi', x.hi)}) | ${x.p.map((v) => show('p1', v)).join(' → ')} | ${Math.abs(x.p[2] - x.p[0]) < 5 ? 'under 5 points' : x.confidence === 'noise' ? 'too noisy to call' : x.confidence}${name === 'col' && sorted.includes(x.id) ? ', rests on your sorting' : ''} | {{${name}.${x.id}.share}} |`;
// The stages as the page will score them, with the finding to name on a card about each.
const LINED = !N.line || !B.stages?.some((x) => x.id === stage) ? ['- Not scored yet: the company\'s stage is missing from ideal.json.'] : (() => { const at = lineFor(N.line, { B, stage, on: { merges: MAIN.merges, mergesBy: MAIN.mergesBy, review: MAIN.waits, times: Boolean(waiting), rework: Boolean(reworkOn) }, bets: null, goal: null })[0];
  return at.stages.map((x) => `- ${LINE.find((y) => y.id === x.id).name}: ${x.label}. ${x.big === '\u2013' ? x.why : `${x.big} ${x.unit}.`}${at.start?.id === x.id ? ` **${at.start.mark === 'Next' ? 'Next' : 'Lowest score'}.**` : ''}${x.id === 'out' ? ' Finding: `room`.' : x.id === 'review' ? (x.slow ? ` Finding: \`wait.${x.slow}\`.` : x.way === 'ai' && x.k !== 'great' ? ' Finding: `stage.review`.' : '') : ['none', 'great'].includes(x.k) ? '' : ` Finding: \`stage.${x.id}\`.`}`); })();
const md = [
  `# Numbers: ${cfg.repos.length > 3 ? `${cfg.repos.length} repositories` : cfg.repos.join(', ')}, ${cfg.start} to ${cfg.end}`,
  `${rows.length} merged pull requests by ${people} people, about ${show('builderDays', total)}: each clock hour in which a person committed is an eighth of a builder-day, up to one day, shared across the pull requests they committed to that day. By those days the ${people} count as ${show('builders', meta.builders)} full-time builders. Three periods: ${meta.periods.join('; ')}.`,
  `${agents.prs} of the pull requests (${show('share', agents.prShare)}, {{agents.prs.share}}) were written by an agent with no person committing, in about ${agents.hours} agent-hours ({{agents.hours}}); they take none of people's builder time, so they are in the counts of pull requests, and in what merged for each builder, and not in the shares of time. ${show('share', agents.withPersonShare)} ({{agents.withPerson.share}}) name an agent as co-author of a person's commits.`,
  `Share is of all builder-days; the range is where it lands in 8 of 10 resamples of the team's weeks. "Change" says whether the move from the first period to the last keeps its direction.`,
  '', '## Areas', '| id | area | share (range) | by period | change | placeholder |', '|---|---|---|---|---|---|', ...areas.map((x) => row(x, 'area')),
  ...(hasBets ? ['', '## Bets and what is left', '| id | bet | share (range) | by period | change | placeholder |', '|---|---|---|---|---|---|', ...columns.map((x) => row(x, 'col')),
    '', `On your bets: ${show('share', onBets)} ({{bets.share}}). Not on a bet: ${show('share', nobet.share)} ({{nobet.share}}).`,
    ...(sorted.length ? ['', 'A change marked "rests on your sorting" shows only because of pieces you placed by your own judgement. Counting just what the strategy, the founder or a project put there, it is under half the size or goes the other way, so another run could see no change. Cards can\'t use that line\'s figures by period. Its share over the whole time is fine there, and `look` can mention the change.'] : []),
    // 5. Most pull requests name a project or ticket, and the report is not using that.
    ...(!byProject && meta.tickets >= 50 ? ['', `${meta.tickets}% of pull requests name a project or ticket, and placing work by project is off. When you hand over the report, offer it in one line: it leaves less to your judgement.`] : []),
    ...(ideal ? ['', `The founder said: ${[...columns.filter((c) => ideal.bets[c.id] != null).map((c) => `${c.name} should get ${show('share', ideal.bets[c.id])} ({{ideal.${c.id}.share}}, ${{ good: 'on target', near: 'close', low: 'too low now', high: 'too high now', split: 'no verdict: time and what merged disagree' }[verdict(c, ideal.bets[c.id])]})`), ideal.none != null && `work on no bet should get ${show('share', ideal.none)} ({{ideal.none.share}}, ${{ good: 'on target', near: 'close', low: 'under it now', high: 'too high now', split: 'no verdict: time and what merged disagree' }[verdict(nobet, ideal.none)]})`].filter(Boolean).join('; ')}.`] : [])] : ['', 'No bets were named for this run, so nothing here says how much time went on them.']),
  '', '## Kinds of work', '| id | kind | share (range) | by period | change | placeholder |', '|---|---|---|---|---|---|', ...kinds.map((x) => row(x, 'kind')),
  '', ...kinds.map((x) => `- **${x.name}.** ${x.says}`),
  `- Keeping the lights on is ${lightsParts.map((x) => `${x.name.toLowerCase()} ${show('share', x.share)} ({{kind.lights.${x.id}.share}})`).join(' and ')}.`,
  ...(reworkOn ? [] : ['', 'No clone was available for the line check, so rework is not separated from other fixes.']),
  ...(rewritten ? ['', `Rework is held to a second figure, counted from the code: of the ${rewritten.lines.toLocaleString('en-US')} lines the team changed, ${show('share', rewritten.share)} ({{rewritten.share}}) replaced or fixed a line merged in the ${RECENT_DAYS} days before (by period: ${rewritten.p.map((v) => (v == null ? 'none' : show('share', v))).join(' → ')}).${rewrittenLimits ? ` For a company at the stage: ${Object.entries(rewrittenLimits).map(([k, l]) => `${k}, ${{ good: 'on target', near: 'close', bad: 'too high' }[rewrittenIs(l, rewritten.share)]} (the target is up to ${l[0]}%, too high is over ${l[1]}%)`).join('; ')}.` : ''} The page puts its flag on rework from this figure.`,
    `That figure is new work that replaced recent code (${show('share', rewritten.parts.replaced)}, {{rewritten.replaced}}) and fixes to recent code (${show('share', rewritten.parts.fix)}, {{rewritten.fix}}). It leaves out two things that also change recent code and are not rework: clean-up, which is platform work taking out what a change left behind, such as a flag, an old path or a one-off script (${show('share', rewritten.parts.cleanup)}, {{rewritten.cleanup}}), and new work that adds at least twice what it removes, so it is building on what just merged (${show('share', rewritten.parts.built)}, {{rewritten.built}}). All four together are ${show('share', rewritten.all)} ({{rewritten.all}}), which is what the published benchmark counts. Which of the four a pull request falls in rests on the kind of work you gave it, so check the kinds of the biggest ones before you lean on the split.`,
    ...(rewritten.biggest.length ? [`What replaced what over the ${cfg.days} days, biggest first: ${rewritten.biggest.map(saysPair).join('; ')}.`] : []),
    ...(rewritten.latest.length ? [`And the biggest in each part of the product in the last ${span} days: ${rewritten.latest.map((x) => `${areaName[x.area]}: ${saysPair(x)}`).join('; ')}.`] : []),
    ...(rewritten.biggest.length || rewritten.latest.length ? ['The page lists these inside Test quality. In a rework card\'s "why", say what was replaced and what by, in a part the page flags. Give a reason only where a title, a description or the founder gives one.'] : []),
    // Where it is: each part and each bet, over the window and in the last period, so a card can say where to plan better.
    ...[['area', 'part of the product', rewritten.areas], ['col', 'bet', rewritten.bets]].filter(([, , list]) => list.length).map(([set, what, list]) => `The same share by ${what}, of its own changed lines, over the window and then in the last ${span} days: ${[...list].sort((a, b) => b.lastRewrote - a.lastRewrote).map((x) => `${x.name} ${show('share', x.share)} ({{rewritten.${set}.${x.id}.share}})${x.p[2] == null ? '' : `, then ${show('share', x.p[2])} ({{rewritten.${set}.${x.id}.p3}})`}`).join('; ')}.`),
    'The rework card says by itself which parts and bets are still over the target, so do not list them in its "why". Say what was being built there and why the rewriting matters.'] : []),
  ...(settled.length ? ['', 'Big moves and rebuilds, each settled as a whole:', '', ...settled.map((j) => `- ${saysJob(j)}. ${j.because}`)] : []),
  ...(agreement ? ['', `A second labelling pass over ${agreement.prs} pull requests put ${agreement.kind}% in the same kind and ${agreement.area}% in the same part of the product.`] : []),
  '', `## Where it went: area by ${hasBets ? 'bet' : 'kind of work'} (share of all time, cells of 1% or more)`, ...A.areas.map((a) => `- ${a.name}: ${cols.filter((c) => grid[a.id][c] >= 1).map((c) => `${colName(c)} ${show('share', grid[a.id][c])}`).join(', ') || 'under 1% everywhere'}`),
  '', '## What shipped', `Overall: ${show('prs', shipped.overall.prs)} pull requests, ${show('builders', shipped.overall.builders)} builders, ${show('perBuilderWeek', shipped.overall.perBuilderWeek)} per builder per week (full weeks ranged ${shipped.overall.weekLow} to ${shipped.overall.weekHigh}).${B.merged ? ` For a company at the stage: ${Object.entries(B.merged.limits).map(([k, [ok, near]]) => { const v = Math.round(shipped.overall.perBuilderWeek * 10) / 10; return `${k}, ${v >= B.merged.exceptional ? 'Exceptional' : v >= ok ? 'Room to grow' : v >= near ? 'Fair' : 'Poor'}`; }).join('; ')}.` : ''}`,
  ...(size.smaller ? [`Pull requests are smaller than in the first report (${size.first.from} to ${size.first.to}): ${size.lines} changed lines on average, against ${size.first.lines}. Every figure per builder here counts them at that first size, so ${shipped.overall.real} a week merged for each builder is about the same work as ${shipped.overall.perBuilderWeek}. Say that output rose only if the counted figure did. Never say the team did less: a small fix can be as much work as a big change.`] : []),
  '| period | pull requests | builders | per builder per week | new-work pull requests | median lines changed |', '|---|---|---|---|---|---|', ...shipped.periods.map((p) => `| ${p.label} | ${p.prs} | ${show('builders', p.builders)} | ${show('perBuilderWeek', p.perBuilderWeek)} | ${p.newPrs} | ${p.medianLines} |`),
  ...(MAIN.merges ? [] : ['', `The main page leaves out how much each builder merges: ${some(regulars, 'person', 'people')} built a third or more of full time, and a figure per builder is about a team only from ${STEADY.people}. Keep it out of \`look\`. Write a \`room\` or \`pile\` card only if merges per builder are Poor at the company's stage.`]),
  ...(waiting ? ['', '## Where pull requests wait', ...(waiting.stages.length ? [`From the ${waiting.reviewed} pull requests someone else approved. The shares count nights and weekends. The hours are working hours, 9 to 5 on weekdays.`, ...waiting.stages.map((s) => `- ${s.name}: ${show('share', s.share)} of the wait. ${saysSlow(s.slow)} (by period: ${s.p.map((h) => saysHours(h, 'working ')).join(', ')}).${limits ? ` For a company at the stage: ${Object.entries(limits).map(([k, l]) => `${k}, ${waitHealth(l[s.id], s.slow)}`).join('; ')}.` : ''}`), `- ${show('share', waiting.unasked)} of the wait for a first review was before anyone was asked for one.`,
      ...(MAIN.waits ? [] : [`The main page leaves this out: someone else approved ${show('share', meta.reviewed)} of what merged, and the waits are about a team's work only from ${REVIEWED}%. Keep them out of \`look\`. Write a wait card only for a step that is Poor at the company's stage.`])]
    : [`Only ${waiting.reviewed} pull requests were approved by someone else, too few to say, so the report leaves this out.`]),
    `Open at once: ${show('openPerBuilder', waiting.open.perBuilder)} per builder (by period: ${waiting.open.p.map((v) => show('openPerBuilder', v)).join(', ')}).`] : ['', 'Review times were not downloaded, so the report leaves out where pull requests wait.']),
  '', '## The stages', 'The page writes its own headline and scores these from the numbers. The stage with the lowest score always gets a card, and so does any that is Poor or Fair. The page marks "Start here" on the action that would change the most, which may be another one. Write its `why` when you can say what was being built there; the page writes a plain one when you leave it out.', ...LINED,
  '', '## Biggest pieces', ...pieces.slice(0, 20).map((p) => `- ${p.area}.${p.id} ${areaName[p.area]}: ${p.name}: ${show('share', p.share)}, ${p.prs} pull requests, ${p.fixes} fixes${p.fixes ? ` (${p.fixesBy.join(', ')} by period)` : ''}`),
  '', '## Findings that hold up', 'Cite these by id in story.json. The page puts its own short version of the sentence on the card, for the whole period where a kind of work or a wait is concerned, so read these for what they say and let `why` stand without them.', ...findings.map((f) => `- \`${f.id}\` (${f.confidence}) ${f.text}`),
  '', '## What the data says about the causes', 'The page marks these itself, as "More likely", on the card for that finding. Nothing here is proof. Where a finding has no line, the data points to no cause. One that "may need less than it looks" is already easing: give the card to a finding that is not, and put this one in `look`. If you do write its card, the page asks only for a check next month.', ...(seen.length ? seen : ['- Nothing stands out.']),
  '', '## Moved, but too noisy to call', ...(noisy.length ? noisy.map((f) => `- ${f.text} Not a finding: the direction flips when the team's weeks are resampled.`) : ['- Nothing.']),
  ...(hasBets ? ['', '## Where each piece was placed', ...(ties.length ? ties.map((t) => `- \`${t.target}\` ${t.name}: ${show('share', t.share)} of time, ${t.bet === 'OUTSIDE' ? 'outside the strategy' : t.bet === 'MIXED' ? 'one pull request at a time' : `toward ${colName(t.bet)}`}${t.from === 'founder' ? ', as the founder said' : t.from ? `. The strategy: “${t.from}”` : t.because ? `. Your reason: ${t.because}` : ''}`) : ['- Nothing of 1% of time or more.']),
  '', '## Not tied to a bet', ...(ask.length ? [asked ? 'Still open.' : 'Place these yourself, the way guide/areas.md says. They go in overrides.tsv as `TARGET<tab>BET`, or `OUTSIDE`, `LIGHTS` or `PLATFORM` when they serve none; then run this again.', ...ask.map((a) => `- \`${a.target}\` ${a.name}: about ${show('builderDays', a.days)} (${show('share', a.share)}), by kind: ${a.kinds.map(([k, d]) => `${KINDS[k].toLowerCase()} ${show('builderDays', d)}`).join(', ')}. For example: ${a.titles.join('; ')}`)] : ['- Nothing above 1% of time is left to place.']),
    ...(byProject ? ['', '## Projects', ...(projects.length ? ['Placing work by its project is on. Each of these is work the tracker ties together. Decide from its name, and from what its pull requests did, which bet it was for, and write it in overrides.tsv as `GROUP<tab>BET`, or `OUTSIDE` when it serves none. The whole project then counts there, whichever screens it touched. Leave out a project that already sits where it belongs, then run this again.',
      ...toPlace.map((g) => `- \`${g.id}\` ${g.title}: ${show('share', g.share)} of time, ${g.prs} pull requests. ${g.placed ? `You placed it: ${g.placed}` : `Now: ${g.now.map(([c, v]) => `${c} ${show('share', v)}`).join(', ')}`}`), ...(projects.length > toPlace.length ? [`- And ${projects.length - toPlace.length} smaller ones, which stay where their pieces put them.`] : [])] : ['Placing work by its project is on, but no two pull requests name the same project or ticket, so there is nothing to place. Check `tickets.txt`, and `tracker.tsv` if the tracker is connected.'])] : [])] : []),
  '', '## Placeholders', ['Write numbers in story.json as placeholders so they cannot drift: `{{area.ID.share}}`, `.p1` `.p2` `.p3` (the three periods), `.change`, `.builderDays`, `.lo`, `.hi`',
    `the same for ${hasBets ? '`col.ID` and ' : ''}\`kind.ID\` (\`new\`, \`invest\`, \`lights\`, \`rework\`)`, `\`{{cell.AREA.COL.share}}\`${hasBets ? '' : ', where COL is `NONE` (new work), `PLATFORM`, `LIGHTS` or `REWORK`'}`,
    '`{{piece.AREA.PIECE.share}}`, `.builderDays`, `.prs`, `.fixes`, `.fixes.share`, `.fixes.recent` (fixes in the last period)', ...(hasBets ? ['`{{bets.share}}`, `{{nobet.share}}`'] : []), '`{{people}}`; `{{prs}}`, `{{builders}}`, `{{days}}`, `{{builderDays}}`', ...(rewritten ? ['`{{rewritten.share}}` and `.p1` `.p2` `.p3`: the share of changed lines that replaced or fixed recent code; `{{rewritten.all}}` for every change to recent code, and `{{rewritten.cleanup}}`, `{{rewritten.built}}`, `{{rewritten.replaced}}`, `{{rewritten.fix}}` for its four parts; `{{rewritten.area.ID.share}}` and `{{rewritten.col.ID.share}}` for one part or bet, with `.p3` for its last period'] : []),
    ...(waiting ? ['`{{openPerBuilder}}`', ...(waiting.stages.length ? ['`{{wait.STAGE.share}}` and `{{wait.STAGE.waited}}` (working hours the slowest quarter goes over), where STAGE is `review`, `approve` or `merge`', '`{{ready.waited}}` (hours within which 3 in 4 merge once ready)'] : [])] : []),
    '`{{shipped.prs}}`, `{{shipped.builders}}`, `{{shipped.perBuilderWeek}}`, `{{shipped.newPrs}}`, `{{shipped.medianLines}}` and each per period as `{{shipped.p1.prs}}`.'].join('; '),
].join('\n') + '\n';
writeFileSync(join(dir, 'digest.md'), md);
if (parts?.gone.length) console.log(`PARTS: the last report had these and areas.json no longer does, so this report can't be read against it there: ${parts.gone.slice(0, 12).join('; ')}${parts.gone.length > 12 ? `; and ${parts.gone.length - 12} more` : ''}. Put them back with the same ids unless the founder asked for the change (guide/areas.md).`);
if (size.reset) console.log(`SIZE: the earlier report covered other repositories (${was.repos.join(', ')}), so its pull request sizes can't be used here. This report starts the count again. Tell the founder in one line when you hand it over.`);
for (const j of settled) console.log(`JOB: ${saysJob(j)}.`);
console.log(`OK: ${rows.length} pull requests, ${findings.length} findings hold up, ${noisy.length} moved but are too noisy to call. Wrote ${join(dir, 'numbers.json')} and ${join(dir, 'digest.md')}.`);
const idle = A.bets.filter((b) => ideal?.bets[b.id] !== 0 && !rows.some((r) => r.col === b.id));
if (idle.length) console.log(`BETS: nothing merged for ${idle.map((b) => b.name).join(', ')}. Ask the founder whether that work is in a repository you haven't read, unless they have told you. guide/areas.md says what to do if it is.`);
if (ask.length && !asked) console.log(`PLACE: digest.md lists ${ask.length} piece${ask.length === 1 ? '' : 's'} whose work is still on no bet. Place them in overrides.tsv and run this again.`);
if (toPlace.length) console.log(`PROJECTS: placing by project is on. digest.md lists ${toPlace.length} project${toPlace.length === 1 ? '' : 's'}, ${toPlace.filter((g) => g.placed).length} placed by you. Go through the list once: place any that sits under the wrong bet in overrides.tsv and run this again. The rest stay where their pieces put them.`);
if (unread) console.log(`FIXES: ${unread} later fix${unread === 1 ? '' : 'es'} to read before Test quality can be trusted. Read ${join(dir, 'fixes-to-read.txt')}, follow the rule at its top to write repairs.tsv, and run this again.`);
if (clear && !clear.items) console.log(clear.left ? `PLANS: ${clear.left} plans still to read for Plan quality. Read ${join(dir, 'plans-to-read')} against guide/plans.md, write plans-read.tsv, and run this again.` : `PLANS: Plan quality has no score until somebody reads the plans${clear.old ? ', and the ones here are from an earlier report' : ''}. Run plans.mjs with --run ${dir}, and follow what it prints. It needs only GitHub.`);
console.log(`NEXT: read ${join(dir, 'digest.md')}, then write story.json (guide/story.md).`);
