#!/usr/bin/env node
// Checks story.json against the numbers and the strategy, then fills both pages.
//   node scripts/page.mjs --run DIR [--short]     --short keeps the pull request page small enough to paste
import { GOALS, habits, saysHabit } from './habits.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FORGOTTEN } from './waits.mjs';
import { evidence, ranked, subjectOf } from './causes.mjs';
import { clearPlans, valueOf } from './value.mjs';
import { APART } from './size.mjs';
import { heading, onlySmaller, PROJECT, SIZES, saysTime, saysWork, LINE, SPARE, levelsOf, lineFor, plansLost, readClear, readRepairs, saysStart, slipped, stageFindings, shownStages } from './stages.mjs';
import { COUNTED, HOLDS, KINDS, kindShares, against, ideals, RESERVED, REVIEWED, STEADY, args, benchmarks, changes, diffDays, failAll, mainPage, need, nice, pct, readJson, rewrittenIs, rewrittenState, addDays, JUDGED_LINES, JUDGED_TIME, kindIs, saysHours, runDir, show, strategyCheck, teammates, said } from './lib.mjs';
import { finishFirst, holdsMore, reviewsAre } from './order.mjs';
import { impactOf, saysMore, saysRange } from './impact.mjs';

const o = args();
const dir = runDir(o);
const N = readJson(need(join(dir, 'numbers.json'), 'Run numbers.mjs first.'));
const P = readJson(join(dir, 'prepared.json'));
const A = readJson(join(dir, 'areas.json'));
let S;
try { S = readJson(need(join(dir, 'story.json'), 'Write story.json first; guide/story.md has the shape.')); } catch (e) { failAll([`story.json is not valid JSON: ${e.message}`], 'story.json'); }
const errors = [];
const M = N.meta;
const hasBets = A.bets.length > 0; // with none named, the report shows the parts of the product against the kinds of work
const HOME = hasBets ? 'Strategy' : 'Builder time'; // the first part of the picture: what the time went on
const ideal = ideals(dir, A); // the split the founder wants, when they gave one
const wanted = (id) => ideal?.bets[id] ?? null;
// A bet, or the work on no bet, against what the founder expected. `i` is the period, 0 for the whole window.
const judgeIt = (c, want, i = 0) => against([c.share, ...c.p][i], want);
const finding = Object.fromEntries(N.findings.map((f) => [f.id, f]));
// The two sections on speed are on the main page only where they are about the team: enough people for a figure per builder, and enough of the work approved by someone else.
const MAIN = mainPage(M, N.waiting);
const column = Object.fromEntries(N.columns.map((c) => [c.id, c]));
// The stages work passes through, scored over the whole window and in each period, and the one to start with.
if (!N.line) failAll(['numbers.json was made by an older kit, which did not score the stages. Run numbers.mjs again, then this. Nothing is downloaded or labelled again'], 'numbers.json');
if (N.line.all.behind?.build && !N.line.all.behind.build.took) failAll(['numbers.json was made by an older kit, which measured less of what is behind each stage. Run numbers.mjs again, then this. Nothing is downloaded or labelled again'], 'numbers.json');
const PERIODS = [0, 1, 2, 3]; // the whole window, then its three parts
const goal = !hasBets || !ideal ? null : ideal.none != null ? 100 - ideal.none : ((l) => (l.length && l.every((c) => wanted(c.id) !== null) ? l.reduce((t, c) => t + wanted(c.id), 0) : null))(N.columns.filter((c) => !RESERVED[c.id]));
const line = ((B0) => lineFor(N.line, { B: B0, stage: B0.stages.some((x) => x.id === said(dir).stage) ? said(dir).stage : B0.stages[0].id, on: { merges: MAIN.merges, mergesBy: MAIN.mergesBy, review: MAIN.waits, times: !!N.waiting, rework: M.rework }, bets: !hasBets ? null : [M.onBets, ...N.nobet.p.map((v) => 100 - v)], goal, names: { areaName: (id) => A.areas.find((a) => a.id === id)?.name || id, kindName: (id) => N.kinds.find((k) => k.id === id)?.name || id } }))(benchmarks(dir, M.repos));
// The lowest score, which always gets a card. Where to start is chosen from the cards further down, by what would change the most.
let start = line[0].start; const scored = Object.fromEntries(line[0].stages.map((x) => [x.id, x]));
for (const f of stageFindings(line[0].stages)) finding[f.id] = f;

// ---- Numbers in the story come from numbers.json, by name.
const fill = (text, at) => String(text ?? '').replace(/\{\{\s*([^}\s]+)\s*\}\}/g, (_, name) => {
  // The day a fix merged, by its pull request, so a date in the story is always the real one.
  const fix = name.startsWith('fixed.') && N.rows.find((r) => r[0] === name.slice(6) && r[6]);
  if (fix) return nice(P.prs[fix[0]].merged);
  if (name.startsWith('fixed.')) { errors.push(`${at}: {{${name}}} is not a fix in this report; use the number of a pull request the finding counts`); return '?'; }
  if (!(name in N.values)) { errors.push(`${at}: {{${name}}} is not a number in numbers.json; digest.md lists the names`); return '?'; }
  return show(name, N.values[name]);
});
// A number typed by hand can be wrong; a claim may only carry the window's own lengths and counts under ten.
const allowed = new Set([M.days, M.span, M.lookback].map(String));
const claim = (text, at) => {
  for (const m of String(text ?? '').replace(/\{\{[^}]*\}\}/g, '').matchAll(/\d[\d,.]*\s?%?/g)) {
    const n = m[0].replace(/[\s,]/g, '').replace(/\.$/, '');
    if (n.endsWith('%') || n.includes('.') || (+n >= 10 && !allowed.has(n))) errors.push(`${at}: "${m[0].trim()}" is typed by hand; write it as a placeholder from digest.md`);
  }
  return fill(text, at);
};
// What the strategy "says" has to be what it says.
const wrong = strategyCheck(dir);
const quote = (text, at) => {
  if (!text) return '';
  errors.push(...wrong(text).map((e) => `${at}: ${e}`));
  return `“${String(text).replace(/^[“"']+|[”"']+$/g, '')}”`;
};
// Nobody is named: not in the story, and not in the titles the second page lists.
const team = teammates(dir, A, Object.values(P.prs).map((p) => p.title));
for (const n of team.found(JSON.stringify(S))) errors.push(`story.json names "${n}", who is one of the builders; the report never names a person`);

// The sample's company is made up, and its name may be someone's real account, so its pull requests are never links.
const url = (key) => { if (M.madeUp) return ''; const m = key.match(/^(\d+)-(\d+)$/); return `https://github.com/${M.repos[m ? m[1] - 1 : 0]}/pull/${m ? m[2] : key}`; };
const num = (key) => +(key.match(/-(\d+)$/)?.[1] ?? key);
const r0 = (v) => Math.round(v);
// What to do about each finding, by what the card rests on and whether its reader is deciding what to back or planning the work.
const ADVICE = readJson(new URL('../advice.json', import.meta.url));
const KIND = { new: 'new', invest: 'invest', lights: 'upkeep', rework: 'rework', PLATFORM: 'invest', LIGHTS: 'upkeep', REWORK: 'rework', NONE: 'unplaced', OUTSIDE: 'unplaced' };
// Platform work can also be too low for the company's stage, and then the advice is the other way round.
const littleInvest = (() => { const at = benchmarks(dir, M.repos).kinds?.healthy?.[said(dir).stage]?.invest, k = N.kinds.find((x) => x.id === 'invest'); return !!(at && k && k.share < at[0]); })();
// Which causes this team's data points to. A run whose numbers were made before the kit tested causes works them out here.
const EV = N.evidence || evidence(N, P.prs, { ideal, against: judgeIt, waitLimits: benchmarks(dir, M.repos).waits?.limits?.[said(dir).stage] || null });
const topic = (f) => {
  if (!f || f.type === 'thin') return 'short';
  if (f.type === 'ideal') return column[f.subject].share < wanted(f.subject) ? 'short' : 'split';
  // Less upkeep is good news: there is nothing to suggest.
  if (KIND[f.subject]) return f.type === 'shrank' ? '' : f.type === 'invest' && littleInvest ? 'little' : KIND[f.subject];
  if (f.type === 'grew') return f.on === 'area' ? 'grew' : 'order';
  if (f.type === 'invest' && littleInvest) return 'little';
  return { shrank: 'short', loose: 'unplaced', outside: 'unplaced', spread: 'split' }[f.type] || f.type;
};
// The small drawings a cause can have. The template draws them.
const PICTURES = ['noplan', 'holes', 'nobody', 'customer', 'first', 'swap', 'pile', 'chain', 'big', 'outgrown', 'loop', 'clash', 'outside', 'unchecked', 'lines', 'code', 'paused', 'faded'];
// Every action is one of the kit's own: its title, steps and "Done when" are in advice.json, with blanks for what differs between teams.
const ACTIONS = ADVICE.cards, LIMIT = ACTIONS.limits;
const wordCount = (t) => String(t).trim().split(/\s+/).filter(Boolean).length;
const DIG = N.line.all.behind || {}, aiReviews = DIG.review?.byAi >= 40;
const BM = benchmarks(dir, M.repos), AT = said(dir).stage, LEVELS = BM.stages?.some((x) => x.id === AT) ? levelsOf(BM, AT) : null, REDONE = BM.kinds?.rewritten?.limits?.[AT];
// Every level and most recommendations depend on the stage, so its absence is the one thing to report.
{ const ids = (BM.stages || []).map((x) => x.id); if (ids.length && !ids.includes(AT)) failAll([AT ? `stage "${AT}" is not one of ${ids.join(', ')}` : `needs "stage", how far along the company is: ${ids.join(', ')}. guide/bets.md says how to settle it with the founder`], 'ideal.json'); }
// The level a stage has to reach next: where Room to grow starts, or Exceptional for one that is there already.
const LEVEL_OF = { ready: 'fresh', plan: 'plan', stock: 'stock', par: 'par', build: 'build', test: 'back' };
const WEEK = (v) => (v === 0.5 ? 'half a week' : `${v} ${v === 1 ? 'week' : 'weeks'}`);
const nextLevel = (id) => { const l = LEVELS?.[LEVEL_OF[id]]; return l ? l[id === 'ready' || id === 'stock' ? (scored[id]?.over ? 0 : 1) : ['bad', 'near'].includes(scored[id].k) ? 1 : 0] : null; };
const pieceName = (id) => { const [a, p] = id.split('.'); return A.areas.find((x) => x.id === a)?.pieces?.find((x) => x.id === p)?.name || ''; };
const sumDays = (l) => l.reduce((t, r) => t + r[5], 0), inLast = (r) => P.prs[r[0]]?.period === 2, lastDays = sumDays(N.rows.filter(inLast));
// With under ten builder-days in the last period, one small pull request can look like where the time goes, so the whole window is read instead.
const THIN = lastDays < 10, countedDays = (THIN ? sumDays(N.rows) : lastDays) || 1;
// What a kind of work's time went on in the last period, by piece of the product, most first: its id, its share of that period's time, and its pull requests, biggest first.
const piecesOf = (kind, whole = THIN, all = whole ? sumDays(N.rows) || 1 : countedDays) => Object.entries(N.rows.filter((r) => (whole || inLast(r)) && r[4] === kind).reduce((m, r) => { (m[`${r[1]}.${r[2]}`] ??= []).push(r); return m; }, {})).map(([id, l]) => ({ id, share: (100 * sumDays(l)) / all, late: sumDays(l.filter(inLast)), days: sumDays(l), must: sumDays(l.filter((r) => N.columns.some((c) => c.gate && c.id === r[3]))), prs: l.sort((a, b) => b[5] - a[5]).map((r) => r[0]) })).filter((x) => pieceName(x.id)).sort((a, b) => b.share - a.share);
// What keeps new work under its target: the kind that is furthest over its own, now or over the whole window. Its card starts with the biggest piece of it that no other card is about.
const OVER = (() => {
  const H = BM.kinds?.healthy?.[AT] || {}, list = ['lights', 'invest'].filter((id) => H[id]).map((id) => { const k = N.kinds.find((x) => x.id === id), all = r0(k.share), now = k.confidence === 'noise' ? all : r0(k.p[2]); return { id, all, now, was: r0(k.p[0]), min: H[id][0], max: H[id][1], by: Math.max(all, now) - H[id][1] }; });
  const w = N.kinds.find((x) => x.id === 'rework'); if (REDONE && N.rewritten?.share > REDONE[0]) list.push({ id: 'rework', all: r0(w.share), now: r0(w.p[2]), was: r0(w.p[0]), max: REDONE[0], by: (w.share * (N.rewritten.share - REDONE[0])) / N.rewritten.share });
  // The kind has to be over its own target. The card says what the time went on, part by part, and leaves which of it matters to its reader.
  const top = list.filter((x) => x.by >= 1).sort((a, b) => b.by - a.by)[0] || null;
  if (!top) return { list };
  const whole = THIN || top.all > top.max;
  return { ...top, list, whole, parts: piecesOf(top.id, whole) };
})();
const FILLS = { lights: 'upkeep', invest: 'invest', rework: 'rework' };
const readyKey = () => (scored.ready.over ? 'toonew' : OVER.id ? FILLS[OVER.id] : 'mixcheck');
// The part with the most new work over 1,000 lines of late. It is named only where it clearly stands out: well ahead of the next part of late, first over the whole window too, and with far more of its own work that big than the team has. Otherwise the advice is for every big build.
const bigNew = (id) => N.rows.filter((r) => r[4] === 'new' && (!id || `${r[1]}.${r[2]}` === id) && P.prs[r[0]].lines > 1000).sort((a, b) => P.prs[b[0]].lines - P.prs[a[0]].lines);
const BIG = (() => { const fresh = N.rows.filter((r) => r[4] === 'new' && inLast(r)), big = bigNew().filter(inLast), of = (l, id) => l.filter((r) => `${r[1]}.${r[2]}` === id).length;
  const [top, next] = [...new Set(big.map((r) => `${r[1]}.${r[2]}`))].filter(pieceName).map((id) => ({ id, n: of(big, id), rate: of(big, id) / of(fresh, id) })).sort((a, b) => b.n - a.n);
  return top && top.n >= 3 && top.n >= 1.5 * (next?.n || 0) && bigNew(top.id).length >= Math.max(...N.rows.map((r) => `${r[1]}.${r[2]}`).filter((id, i, l) => l.indexOf(id) === i).map((id) => bigNew(id).length)) && top.rate >= (1.5 * big.length) / fresh.length ? { id: top.id, name: pieceName(top.id) } : null; })();
// What "Done when" asks for on a card about time: where Room to grow starts, the same level its row and its drawing show.
const goalOf = (f, key) => { if (key === 'reapprove') return `${GOALS.reapprove.goal} working hours`;
  const h = f?.id === 'stage.build' ? BM.line.build.limits[AT]?.[1] : f?.id === 'stage.review' ? BM.line.review.limits[AT]?.review[1] : f?.on === 'wait' ? BM.line.review.people[f.subject]?.[1] : null;
  if (f?.id === 'stage.plan' || f?.id === 'stage.test') return String(nextLevel(f.subject));
  if (f?.type === 'rework') return String(REDONE?.[0] ?? 5);
  return h == null ? 'a few hours' : `${h} ${f?.on === 'wait' ? 'working ' : ''}hours`; };
// The answer whose absence alone keeps the most plans from being clear, where adding it would turn at least a quarter of the unclear ones and it stands well ahead of the next. Only plans that could be opened count.
const GAPS = ['who it\u2019s for and why', 'one result you can check', 'what\u2019s out of scope', 'what happens in the edge cases', 'what was decided', 'what new screens look like'];
const gapOf = (() => { const l = (readClear(dir, M.end).items || []).filter((x) => x.yes && !x.clear && x.from !== 'named'), n = GAPS.map((_, i) => l.filter((x) => x.yes[i] === false && x.yes.filter((y) => y === false).length === SPARE + 1).length), i = n.indexOf(Math.max(...n)), next = Math.max(...n.filter((_, j) => j !== i));
  return l.length && n[i] * 4 >= l.length && n[i] - next >= 3 ? { i, n: n[i], of: l.length } : null; })();
// With nothing written for most of the work that lacked a clear plan, the question is where the plans are, and not what they leave out.
const noneWritten = ((R) => !!R && (R.from[2] + R.from[3]) * 2 >= R.n - Math.round((R.share * R.n) / 100))(N.line.all.read), planGap = !noneWritten && gapOf ? GAPS[gapOf.i] : '';
const steps = Object.fromEntries((S.fit || []).map((x) => [x.bet, (x.steps || []).map((y) => y.state)]));
const shortOf = (id) => { const want = wanted(id); return want === null ? 'thin' : steps[id]?.length && steps[id].every((x) => x === 'done') ? 'next' : column[id].gate ? 'mustdo' : 'less'; };
// How reviews stand and what more work at once has to wait for. The whole page follows this one answer.
const DELIVERY = (() => { const R = scored.review, now = line.at(-1).stages.find((x) => x.id === 'review'), late = N.line.p?.[2]?.behind?.review?.slow, eased = ['bad', 'near'].includes(R.k) && !!now?.k && !['bad', 'near'].includes(now.k) && !!now.big && late * 2 <= N.line.all.behind?.review?.slow ? now : null;
  const p = R.way === 'ai' ? [0, 1, 2].map((i) => N.line.p[i]?.whole) : N.waiting?.stages?.find((x) => x.id === R.slow)?.p;
  const reviews = reviewsAre({ k: R.k, eased, p: p || [], pile: !!finding.pile }); return { eased, reviews, holds: holdsMore(reviews, scored.test.k) }; })();
// Which card a finding gets. Most name a problem and leave its cause to be found, because the numbers show what happened and seldom why.
const actionFor = (f, c) => {
  if (c.auto) return c.auto;
  if (!f) return 'claim';
  if (f.id === 'stage.par') return DELIVERY.reviews === 'backed' ? 'parallellater' : 'parallel';
  if (f.id === 'stage.ready') return readyKey();
  if (f.id === 'stage.stock') return scored.stock.over ? 'waiting' : 'runout';
  const t = topic(f);
  if (t === 'review') return c.recent ? 'slower' : 'slowfirst';
  if (t === 'slow') return EV['stage.build']?.bigbuild ? 'slowbig' : 'slow';
  if (t === 'untested') return 'late';
  if (t === 'planless') return N.line.all.read.from[0] * 2 < N.line.all.read.n ? 'findplans' : noneWritten ? 'planless' : planGap ? 'plangap' : 'gaps';
  if (t === 'short') return f.type === 'shrank' && !(f.on === 'col' && wanted(f.subject) !== null && judgeIt(column[f.subject], wanted(f.subject)) === 'low') ? 'fell' : shortOf(f.subject);
  if (t === 'room') return c.about ? shortOf(c.about) : DELIVERY.reviews === 'backed' ? 'parallellater' : 'parallel';
  // Already easing by itself: the card asks for a check next month, and no more.
  if (t === 'repeat') return EV[f.id]?.settling ? 'settled' : 'repeat';
  if (t === 'unplaced') return EV[subjectOf(f, t, c.about)]?.stopped ? 'stopped' : c.paused ? 'paused' : 'unplaced';
  if (t === 'order') return f.type === 'order' ? 'order' : 'grewbet';
  if (t === 'split') return f.type === 'ideal' ? 'over' : hasBets ? 'split' : 'nobets';
  return t;
};
// The team's own data on a cause is filed by what the card is about, not by which card it got.
const EVIDENCE = { less: 'short', mustdo: 'short', thin: 'short', fell: 'short', next: 'short', parallel: 'agents', parallellater: 'agents', upkeep: 'upkeep', invest: 'invest', rework: 'rework', pile: 'pile', fewer: 'more', further: 'more' };
const seenFor = (key, f, about) => EV[f && f.on === 'line' && key === 'rework' ? 'rework' : subjectOf(f, EVIDENCE[key] || key, about)];
// The figures a card's own words use, each from numbers.json. A blank with no figure stops the build, so no card goes out with a gap in it.
const one = (v) => String(Math.round(v * 10) / 10);
const recentIf = (all, now, max) => (max != null && all <= max && now > max ? { share: now, when: ` in the last ${M.span} days` } : { share: all, when: '' });
const figures = (key, f, c) => {
  const T = N.line.all, R = T.read, H = BM.kinds?.healthy?.[AT] || {}, col = f?.on === 'col' ? column[f.subject] : c.about ? column[c.about] : null, it = col || (f?.on === 'area' ? N.areas.find((x) => x.id === f.subject) : null), h = c.habit;
  const range = (id) => ({ low: H[id]?.[0], high: H[id]?.[1] }), kindOf = (id) => N.kinds.find((x) => x.id === id), was = it && { from: r0(it.p[0]), to: r0(it.p[2]) };
  if (h) return { share: h.v, rest: ['owned', 'risky'].includes(key) ? h.of - h.n : 100 - h.v, n: key === 'risky' ? h.of - h.n : h.n, of: h.of, hours: h.v, target: `${h.goal} working hours`, missing: h.words };
  if (['upkeep', 'invest'].includes(key)) { const k = kindOf(key === 'upkeep' ? 'lights' : 'invest'), max = H[k.id]?.[1]; return { ...recentIf(r0(k.share), k.confidence === 'noise' ? 0 : r0(k.p[2]), max), target: max }; }
  if (key === 'rework') return { ...recentIf(r0(N.rewritten.share), r0(N.rewritten.p[2] ?? 0), REDONE?.[0]), target: REDONE?.[0], part: f.on === 'area' ? subjectName(f, c) : hotArea() };
  if (key === 'repeat') { const id = f.id.split('.').slice(1).join('.'), l = N.rows.filter((r) => `${r[1]}.${r[2]}` === id), rate = (x) => r0((100 * x.filter((r) => r[6]).length) / x.length); return { share: rate(l), prs: l.length, rate: rate(N.rows) }; }
  if (['unplaced', 'stopped'].includes(key)) return { share: r0(c.about ? N.values[`cell.${c.about}.NONE.share`] : f.on === 'area' ? f.time : col.share), ...(!c.about && f.on === 'col' && { part: f.subject === 'NONE' ? 'New work on no bet' : 'Work outside the strategy' }) };
  if (key === 'paused') { const since = N.rows.filter((r) => P.prs[r[0]].merged > c.paused), mine = since.filter((r) => (c.about ? r[1] === c.about && r[3] === 'NONE' : `${r[1]}.${r[2]}` === f.id.split('.').slice(1).join('.'))); return { date: nice(c.paused), share: r0((100 * sumDays(mine)) / (sumDays(since) || 1)) }; }
  if (key === 'order') { const lo = column[f.id.split('.')[2]]; return { share: r0(col.share), other: lo.name, share2: r0(lo.share) }; }
  if (['less', 'mustdo', 'thin', 'next', 'over'].includes(key)) return { share: r0(col.share), ideal: wanted(col.id) };
  if (['fell', 'grew', 'grewbet'].includes(key)) return was;
  if (['runout', 'waiting'].includes(key)) return { weeks: f.stage.big };
  if (key === 'little') return { share: r0(kindOf('invest').share), ...range('invest') };
  if (key === 'toonew') return { share: r0(T.fresh), ...range('new') };
  if (key === 'mixcheck') { const k = N.kinds.filter((x) => x.id !== 'new').sort((a, b) => b.share - a.share)[0]; return { share: r0(T.fresh), kind: k.name[0].toLowerCase() + k.name.slice(1), share2: r0(k.share) }; }
  if (key === 'planless') return { n: R.from[2] + R.from[3], of: R.n };
  if (key === 'findplans') return { n: R.from[0], of: R.n };
  if (key === 'plangap') return { gap: planGap, n: gapOf.n, of: gapOf.of, target: nextLevel('plan') };
  if (key === 'gaps') return { n: (readClear(dir, M.end).items || []).filter((x) => x.yes && !x.clear).length, target: nextLevel('plan') };
  if (key === 'late') return { share: r0(T.back), target: nextLevel('test') };
  if (key === 'fewer') return { now: N.line.pace.now, before: N.line.pace.before };
  if (key === 'further') return { n: pct(N.shipped.overall.perBuilderWeek), more: Math.round(100 * (value.more - 1)) };
  if (key.startsWith('parallel')) return { n: T.perDay, target: nextLevel('par') };
  if (['slow', 'slowbig'].includes(key)) return { hours: r0(T.build), working: r0(T.buildWork) >= 1 ? `or over ${r0(T.buildWork)} in working hours` : 'nights included', target: `${nextLevel('build')} hours` };
  if (key === 'size') return { median: N.shipped.overall.medianLines };
  if (key === 'aiwait') return { hours: r0(c.recent ? N.line.p[2].whole : T.whole), when: c.recent ? ` in the last ${M.span} days` : '', target: `${BM.line.review.limits[AT]?.review[1]} hours` };
  if (f?.on === 'wait') { const s = N.waiting.stages.find((x) => x.id === f.subject), n = BM.line.review.people[f.subject][1]; return { hours: one(c.recent ? s.p[2] : s.slow), now: one(s.p[2] ?? s.slow), before: one(s.p[0] ?? s.slow), when: c.recent ? ` in the last ${M.span} days` : '', target: `${n} working hours` }; }
  return {};
};
// The names a bet, a part of the product or a piece of it goes by in a sentence.
const bare = (n) => n.toLowerCase().replace(/^the /, '');
const NAMED = [...A.bets, ...A.areas, ...A.areas.flatMap((a) => a.pieces || [])].flatMap((x) => [x.name, ...(x.also || [])]);
const subjectName = (f, c) => {
  if (!f) return '';
  if (c.about) return column[c.about]?.name || A.areas.find((a) => a.id === c.about)?.name || '';
  const [, area, piece] = f.id.match(/^(?:repeat|rework|outside)\.([^.]+)\.([^.]+)$/) || [];
  if (area) return A.areas.find((a) => a.id === area)?.pieces?.find((p) => p.id === piece)?.name || '';
  if (RESERVED[f.subject]) return '';
  return (f.on === 'area' ? A.areas.find((a) => a.id === f.subject) : column[f.subject])?.name || '';
};
const how = (f, t = topic(f)) => { const a = ADVICE[t]; return a?.do ? { causes: a.causes || null, text: a.do.text, helps: a.helps ? [a.helps.text, a.helps.page] : null } : null; };
// The pull requests a prompt sends the agent to first, by what the card is about. A number on the page the agent can open says more than a description of it.
const ref = (key) => { const m = String(key).match(/^(\d+)-(\d+)$/); return M.repos.length > 1 && m ? `${M.repos[m[1] - 1].split('/')[1]}#${m[2]}` : `#${num(String(key))}`; };
const refs = (keys, n = 8) => [...new Set(keys)].filter((k) => P.prs[k]).slice(0, n).map(ref).join(', ');
const fixPairs = (() => { let l; return () => (l ??= (() => { const at = join(dir, 'rework.json'); if (!existsSync(at)) return []; const R = readJson(at), said = readRepairs(join(dir, 'repairs.tsv')), kind = Object.fromEntries(N.rows.map((r) => [r[0], r]));
  return Object.entries(R.prs || R).flatMap(([fix, v]) => (kind[fix]?.[6] ? (v?.[4] || []).filter(([from, lines]) => lines >= 5 && kind[from]?.[4] === 'new' && said.get(`${from}|${fix}`) !== false).map(([from, lines]) => [fix, from, lines]) : [])).sort((a, b) => P.prs[b[0]].merged.localeCompare(P.prs[a[0]].merged) || b[2] - a[2]); })()); })();
const unclear = () => { const { items } = readClear(dir, M.end); return (items || []).filter((x) => !x.clear).sort((a, b) => b.day.localeCompare(a.day)); };
const buildTimes = () => { const at = join(dir, 'prs.jsonl'), rv = join(dir, 'reviews.json'); if (!existsSync(at) || !existsSync(rv)) return [];
  const R = readJson(rv).prs || {}, raw = readFileSync(at, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)), many = {}; for (const p of raw) for (const c of p.commits || []) many[c[0]] = (many[c[0]] || 0) + 1;
  const byNum = new Map(raw.map((p) => [`${p.repo}#${p.number}`, p]));
  return N.rows.map((r) => { const m = r[0].match(/^(\d+)-/), p = byNum.get(`${M.repos[m ? m[1] - 1 : 0]}#${num(r[0])}`), x = R[r[0]]; if (!p || !x) return null;
    const from = (p.commits || []).filter((c) => many[c[0]] === 1).map((c) => Date.parse(c[2]?.[0]?.[3])).filter(Boolean).sort((a, b) => a - b)[0], ready = Math.max(Date.parse(x.opened), ...x.events.filter(([k]) => k === 'ready').map(([, t]) => Date.parse(t))); return from && ready > from ? [r[0], ready - from] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1]); };
const slowBuilds = () => buildTimes().map(([k]) => k);
const mergeTimes = () => { const at = join(dir, 'reviews.json'), R = existsSync(at) ? readJson(at).prs || {} : {}; return N.rows.map((r) => { const x = R[r[0]]; return x && [r[0], Date.parse(P.prs[r[0]].mergedAt || P.prs[r[0]].merged) - Math.max(Date.parse(x.opened), ...(x.events || []).filter(([k]) => k === 'ready').map(([, t]) => Date.parse(t)))]; }).filter((x) => x && x[1] > 0).sort((a, b) => b[1] - a[1]); };
const slowMerges = () => mergeTimes().map(([k]) => k);
// The fixes a `repeat` card rests on, latest first.
const fixesOf = (f) => { const id = f.big.split('.').slice(1, 3).join('.'); return N.rows.filter((r) => `${r[1]}.${r[2]}` === id && r[6]).map((r) => r[0]).sort((a, b) => P.prs[b].merged.localeCompare(P.prs[a].merged)); };
// The planned work that at least two of the latest 12 fixes belong to, two at most. The team may be on it already.
const coveredBy = (f) => { const l = fixesOf(f).slice(0, 12), n = {}; for (const k of l) { const g = P.prs[k].group; if (P.groups[g]?.planned) n[g] = (n[g] || 0) + 1; }
  return Object.entries(n).filter(([, k]) => k > 1).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([g, k]) => ({ n: k, of: l.length, ref: P.groups[g].ref || '', pr: l.find((q) => P.prs[q].group === g), title: team.hide(P.groups[g].title) })); };
const coveredSay = (l) => (l.length ? `Of the latest ${l[0].of} fixes, ${l.map((x) => `${x.n} ${x.ref ? `name ${x.ref},` : 'belong to'} “${x.title}”`).join(' and ')}. ${l.length > 1 ? 'They' : 'It'} may already cover this.` : '');
const readFirst = (c, cut = 0) => { const f = c.f; if (c.habit) return c.habit.hit.length ? `${c.habit.says.list}: ${refs(c.habit.hit, 10)}.` : ''; if (!f) return c.keys.length ? `Start with ${refs(c.keys)}.` : '';
  if (['smaller', 'smallwait', 'size'].includes(c.key)) { const l = bigNew(BIG?.id), late = l.filter(inLast); return l.length ? `Start with the biggest${BIG ? ` in ${BIG.name}` : ''}: ${refs((late.length >= 3 ? late : l).map((r) => r[0]))}.` : ''; }
  if (f.type === 'repeat') { const l = fixesOf(f), most = cut > 1 ? 12 : 24, by = {}, on = coveredBy(f); for (const k of l.slice(0, most)) (by[nice(P.prs[k].merged)] ??= []).push(k);
    return l.length ? `The ${l.length > most ? `latest ${most} of the ${l.length}` : l.length} fixes by merge date: ${Object.entries(by).map(([d, x]) => `${d} ${refs(x, most)}`).join('; ')}. Some fixes may be filed under a neighboring part, so look there too.${on.length ? ` ${on.map((x) => `${x.n} of the latest ${x.of} ${x.ref ? 'name' : 'belong to the same project as'} ${x.ref || ref(x.pr)}`).join(', and ')}, so read ${on.length > 1 ? 'those' : 'that'} first.` : ''}` : `Start with ${refs(c.keys)}.`; }
  if (f.id === 'stage.ready' && c.key !== 'rework') return OVER.parts && Object.values(FILLS).includes(c.key) ? `The ones that took the most time. ${OVER.parts.slice(0, 3).map((x) => `${pieceName(x.id)}: ${refs(x.prs, 4)}`).join('; ')}.` : `Start with ${refs(N.rows.filter((r) => inLast(r) && r[4] !== 'new').sort((a, b) => b[5] - a[5]).map((r) => r[0]))}.`;
  if (f.id === 'stage.plan') { const l = unclear(), none = l.filter((x) => !x.yes), some = l.filter((x) => x.yes), use = ['planless', 'findplans'].includes(c.key) ? none : c.key === 'plangap' ? fellShort() : some; return use.length ? `${use.length > 8 ? `8 of the ${use.length}, latest first. ` : ''}${use === none ? 'No plan from before the build was found for these' : 'These started from a plan that fell short'}: ${use.slice(0, 8).map((x) => `${refs(x.prs, 1)}${x.plan ? ` (${x.plan})` : ''}`).join(', ')}.` : ''; }
  if (f.id === 'stage.test') { const l = fixPairs().slice(0, 8); return l.length ? `The latest: ${l.map(([a, b]) => `${ref(a)} fixed ${ref(b)}`).join(', ')}.` : ''; }
  if (f.id === 'stage.build') { const l = slowBuilds(); return l.length ? `The slowest: ${refs(l, 10)}.` : ''; }
  if (c.key === 'rework') { const hot = new Set((reworkWhere?.hot || []).map((x) => x.id)), all = [...(N.rewritten?.latest || []).filter((x) => !hot.size || hot.has(x.area)), ...(N.rewritten?.biggest || [])].filter((x, i, l) => l.findIndex((y) => y.id === x.id) === i).slice(0, 5); return all.length ? `The biggest${hot.size ? ', the parts over the target first' : ''}:\n${all.map((x) => `- ${ref(x.pr)} in ${A.areas.find((y) => y.id === x.area)?.name || 'the product'}: replaced ${x.lines.toLocaleString('en-US')} lines ${x.own ? 'of its own earlier work' : 'of other work'}${x.was ? `, mostly from ${ref(x.was)}` : ''}, ${x.days} day${x.days === 1 ? '' : 's'} old`).join('\n')}` : ''; }
  if (c.key === 'toonew') return '';
  if (c.key === 'aiwait') { const l = slowMerges(); return l.length ? `The slowest: ${refs(l, 10)}.` : ''; }
  const slow = f.on === 'wait' && ((s) => (c.recent && s?.late?.length ? s.late : s?.prs))(N.waiting.stages.find((x) => x.id === f.subject)), keys = (slow?.length ? slow : c.keys).map((x) => (Array.isArray(x) ? x[0] : x));
  return keys.length ? `Start with ${refs(keys)}.` : ''; };
// Where in the product a card's problem is, as bars, worst first, so its reader sees which parts to look at before any pull request. Null where the finding is not about one part more than another.
const areaName = (id) => A.areas.find((x) => x.id === id)?.name || '', rowOf = Object.fromEntries(N.rows.map((r) => [r[0], r])), PARTS = 8;
// A piece of work can be several pull requests. It belongs to the part of the product most of its builder time went on.
const areaOf = (keys) => { const t = {}; for (const k of keys) if (rowOf[k]) t[rowOf[k][1]] = (t[rowOf[k][1]] || 0) + rowOf[k][5] + 1e-6; return Object.entries(t).sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };
const fellShort = () => { const i = gapOf?.i; return (readClear(dir, M.end).items || []).filter((x) => x.yes && x.yes[i] === false).sort((a, b) => b.day.localeCompare(a.day)); };
const noPlan = () => unclear().filter((x) => !x.yes);
const slowest = (l) => { const s = [...l].sort((a, b) => a - b); return s[Math.round(0.75 * (s.length - 1))]; };
const partsOf = (c) => { const f = c.f, H = c.habit, made = (title, l, key, tip) => { const bars = l.filter(([n, v]) => n && v > 0).slice(0, PARTS); return bars.length > 1 ? { title, bars, ...(key && { key }), ...(tip && { tip }) } : null; };
  // Waits that are much the same everywhere point at no one part. The panel still shows them and says so, and the card leaves them out.
  const even = (x) => (x && x.bars[0][1] < 1.25 * x.bars.at(-1)[1] ? { ...x, title: `${x.title}: about the same in every part`, flat: 1 } : x);
  const counts = (hit, all) => { const n = {}, k = {}; for (const a of all) n[a] = (n[a] || 0) + 1; for (const a of hit) k[a] = (k[a] || 0) + 1; return Object.keys(k).sort((a, b) => k[b] - k[a] || k[b] / n[b] - k[a] / n[a]).map((a) => [areaName(a), k[a], 0, `${k[a]} of ${n[a]}`]); };
  const timed = (l, say) => { const by = {}; for (const [k, ms] of l) if (rowOf[k]) (by[rowOf[k][1]] ??= []).push(ms / 36e5); return Object.entries(by).filter(([, x]) => x.length >= 10).map(([a, x]) => [areaName(a), slowest(x), 0, say(slowest(x))]).sort((a, b) => b[1] - a[1]); };
  const time = (keep, lit, all = sumDays(N.rows) || 1) => { const by = {}; for (const r of N.rows) if (keep(r)) by[`${r[1]}.${r[2]}`] = (by[`${r[1]}.${r[2]}`] || 0) + r[5]; return Object.entries(by).filter(([id]) => pieceName(id)).sort((a, b) => b[1] - a[1]).map(([id, d]) => { const v = (100 * d) / all; return [pieceName(id), v, id === lit ? 1 : 0, v < 1 ? 'under 1%' : `${r0(v)}%`]; }); };
  if (c.spots) return c.spots;
  if (H?.bars) return { title: H.says.spots, bars: H.bars };
  if (H?.hours) return even(made(H.says.spots, timed(H.all.map((k) => [k, H.hours[k] * 36e5]), saysWork)));
  if (H) { const m = made(H.says.spots, counts(H.hit.map((k) => rowOf[k][1]), H.all.map((k) => rowOf[k][1]))); return m && { ...m, key: H.says.key }; }
  if (f?.type === 'repeat') { const id = f.id.split('.').slice(1).join('.'), of = (late) => { const by = {}; for (const r of N.rows) if (r[6] && (!late || inLast(r))) by[`${r[1]}.${r[2]}`] = (by[`${r[1]}.${r[2]}`] || 0) + 1; return Object.entries(by).filter(([x]) => pieceName(x)).sort((a, b) => b[1] - a[1] || (b[0] === id) - (a[0] === id)).map(([x, n]) => [pieceName(x), n, x === id ? 1 : 0, String(n)]); };
    // The last period says what keeps breaking now. Where this part is not near the top of it, the whole window is what the card rests on.
    const late = of(true), now = late.findIndex((x) => x[2]) >= 0 && late.findIndex((x) => x[2]) < 3; return made(`Fixes merged ${now ? `in the last ${M.span}` : `over all ${M.days}`} days, by part of the product`, now ? late : of(false)); }
  if (f?.id === 'stage.plan') { const all = readClear(dir, M.end).items || [], gap = c.key === 'plangap'; return made(gap ? `Plans that don\u2019t say ${planGap}, by part of the product` : 'Projects with no plan written before the build, by part of the product', gap ? counts(fellShort().map((x) => areaOf(x.prs)), all.filter((x) => x.yes && x.yes[gapOf.i] !== null).map((x) => areaOf(x.prs))) : counts(noPlan().map((x) => areaOf(x.prs)), all.map((x) => areaOf(x.prs))), gap ? ['Don\u2019t say it', 'Say it'] : ['No plan written first', 'Had a plan'], gap ? '' : PROJECT); }
  if (f?.id === 'stage.test') return made('New work that needed a fix within 3 weeks, out of all of it there', (DIG.test?.areas || []).map(([a, n, share, k]) => [areaName(a), share, 0, `${share}% (${k} of ${n})`]));
  if (f?.id === 'stage.build') return even(made('How long until 3 in 4 builds are ready for review', timed(buildTimes(), saysTime)));
  // The slow ones can all be in parts too small to show. Then the parts would seem to contradict the figure above them, so the chart shows how long the pull requests took instead.
  if (f?.id === 'stage.review') { const l = mergeTimes(), parts = timed(l, saysTime), h = l.map(([, ms]) => ms / 36e5), n = (a, b) => h.filter((x) => x > a && x <= b).length;
    return parts.length && parts[0][1] >= 0.8 * slowest(h) ? even(made('How long until 3 in 4 merge once ready', parts)) : made('How long pull requests took to merge once ready', [['Within an hour', 0, 1], ['1 to 8 hours', 1, 8], ['8 to 24 hours', 8, 24], ['Over a day', 24, Infinity]].map(([t, a, b]) => [t, n(a, b), 0, `${n(a, b)} of ${h.length}`])); }
  if (f?.on === 'wait') { const s = N.waiting.stages.find((x) => x.id === f.subject), l = s?.areas?.[c.recent ? 1 : 0]; return l ? even(made(`${{ review: 'How long until 3 in 4 get a person\u2019s review', approve: 'How long 3 in 4 are in review before they are approved', merge: 'How long until 3 in 4 merge once approved' }[f.subject]}${c.recent ? `, in the last ${M.span} days` : ''}`, l.map(([a, , h]) => [areaName(a), h, 0, saysWork(h)]))) : null; }
  if (c.key === 'rework' && reworkWhere) return made(`Share of code written that replaced recent code, in the last ${M.span} days`, reworkWhere.areas.filter((x) => x.p[2] != null && x.last >= JUDGED_LINES.window && x.time >= JUDGED_TIME).map((x) => [x.name, r0(x.p[2]), x.id === (f?.on === 'area' ? f.subject : reworkWhere.hot[0]?.id) ? 1 : 0, `${r0(x.p[2])}%`]).sort((a, b) => b[1] - a[1] || b[2] - a[2]));
  if (['lights', 'invest'].includes(f?.id)) return made(`Where ${KIND_WORDS[f.id].toLowerCase()} went, as a share of builder time`, time((r) => r[4] === f.id));
  if (f?.type === 'outside') { const id = f.id.split('.').slice(1).join('.'); return made('New work on no bet, as a share of builder time', time((r) => r[4] === 'new' && RESERVED[r[3]] && !(N.columns.find((x) => x.id === r[3]) || {}).gate, id)); }
  if (f?.on === 'col' && column[f.subject]) { const l = time((r) => r[3] === f.subject, null, sumDays(N.rows.filter((r) => r[3] === f.subject)) || 1); return made(`What the time on ${column[f.subject].name} went on`, l); }
  return null; };
// The pull requests a card rests on, for its reader to open: each one's title and link, and what to note about it, under the part of the product it is in. Named the way the pull request list names them, so nobody's name is in a title.
const BEHIND = 8, EACH = 3;
const behindOf = (c) => { const f = c.f, keys = (l) => [...new Set(l.map((x) => (Array.isArray(x) ? x[0] : x)))].filter((k) => P.prs[k]), lines = (k) => `${P.prs[k].lines.toLocaleString('en-US')} lines`, when = (k) => nice(P.prs[k].merged);
  // Up to three from each part, in the order the bars put them, so the list reads as examples of what they show.
  const list = (title, l, note, by = 'area') => { const all = keys(l), part = (k) => (by === 'area' ? areaName(rowOf[k]?.[1]) : by === 'piece' ? pieceName(`${rowOf[k]?.[1]}.${rowOf[k]?.[2]}`) : ''), row = (k) => [ref(k), url(k), team.hide(P.prs[k].title), note?.(k) || '', part(k)]; if (!all.length) return null;
    if (!by) return { title, rows: all.slice(0, BEHIND).map(row) };
    const names = [...new Set([...(c.spots?.bars || []).map(([n]) => n), ...all.map(part)])].filter((n) => all.some((k) => part(k) === n)).slice(0, 4); return { title, rows: names.flatMap((n) => all.filter((k) => part(k) === n).slice(0, EACH).map(row)) }; };
  if (c.habit) return list(c.habit.says.list, c.habit.hit, c.habit.marks ? (k) => `Added ${[...new Set(c.habit.marks[k])].slice(0, 2).join(', ')}` : c.habit.hours ? (k) => `Waited ${saysWork(c.habit.hours[k])}` : when);
  if (['smaller', 'smallwait', 'size'].includes(c.key)) { const l = bigNew(BIG?.id), late = l.filter(inLast); return list('The biggest new pull requests', late.length >= 3 ? late : l, lines, 'piece'); }
  if (f?.type === 'repeat') { const id = f.id.split('.').slice(1).join('.'); return list(`The latest fixes in ${pieceName(id)}`, N.rows.filter((r) => `${r[1]}.${r[2]}` === id && r[6]).sort((a, b) => P.prs[b[0]].merged.localeCompare(P.prs[a[0]].merged)), when, ''); }
  if (f?.id === 'stage.plan') { const l = c.key === 'plangap' ? fellShort() : noPlan(); return list(c.key === 'plangap' ? 'What was built from them' : 'What was built with no plan found', l.map((x) => x.prs[0]), when); }
  if (f?.id === 'stage.test') { const l = fixPairs(), of = Object.fromEntries(l.map(([a, b]) => [a, b])); return list('The latest fixes to new work', l, (k) => `Fixed ${ref(of[k])}`); }
  if (f?.id === 'stage.build') return list('The slowest builds', slowBuilds(), lines);
  if (c.key === 'rework') { const hot = new Set((reworkWhere?.hot || []).map((x) => x.id)), l = [...(N.rewritten?.latest || []).filter((x) => !hot.size || hot.has(x.area)), ...(N.rewritten?.biggest || [])], of = Object.fromEntries(l.map((x) => [x.pr, x.lines])); return list('The biggest replacements', [...l].sort((a, b) => b.lines - a.lines).map((x) => x.pr), (k) => `Replaced ${of[k].toLocaleString('en-US')} lines`); }
  if (f?.on === 'wait') { const s = N.waiting.stages.find((x) => x.id === f.subject), now = c.recent && s?.late?.length; return list('The longest waits', now ? s.late : s?.prs || c.keys, when); }
  if (f?.id === 'stage.ready' && c.fills && c.fills !== 'rework') return list('What took the most of it', N.rows.filter((r) => r[4] === OVER.id).sort((x, y) => y[5] - x[5]), null, 'piece');
  if (f?.id === 'stage.review') return list('The slowest to merge once ready', slowMerges(), when);
  if (f?.on === 'col' && column[f.subject]) return list('What took the most builder time', N.rows.filter((r) => r[3] === f.subject).sort((a, b) => b[5] - a[5]), null, 'piece');
  return list('What took the most builder time', c.keys, null, ''); };
// What the bars beside a stage count, for a prompt, where there is no drawing to say it.
const PIC_SAYS = { review: 'By when it was ready: ', build: 'Builds, by how long they took: ', test: 'When the fixes came: ', par: 'Building days, by pull requests in progress for each builder: ' };
// What the reader's agent gets when they press a button: what the report found, then four steps in the same order on every card. It diagnoses, reports, proposes one change, and does nothing before a yes.
const prompts = (c) => { let cut = 0; const fits = (make) => { let t; for (cut = 0; cut < 4; cut++) { t = make(); if (Buffer.byteLength(t) <= 4000) return t; } return t; };
  const a = ADVICE[c.topic], P0 = ADVICE.prompt, blanks = (t) => t.replace(/\{(\w+)\}/g, (_, k) => ({ span: M.span, part: c.part || 'the biggest', date: c.date, gap: planGap, missing: c.habit?.words })[k] ?? '');
  // Three kinds of prompt: a problem to look into, a finding whose cause the numbers show, and an action from a report made before the kit told them apart.
  const Q = P0[c.sees] || {}, prob = c.sees === 'problem';
  const found = () => [Q.open ? Q.open.replace('{title}', c.title) : `I picked this from my AI SDLC assessment: ${c.title}`, Q.start || P0.start,
    [`What the report found, in pull requests merged from ${nice(M.start)} to ${nice(M.end)} in ${M.repos.join(', ')}:`, `- ${[c.bold && c.under ? `${c.bold} ${c.under}.` : '', c.say, c.why, c.start].filter(Boolean).join(' ')}`, ...(c.where && cut < 2 ? [`- ${c.where}`] : []), ...(c.proof && cut < 1 ? c.proof.rows.map(([n, x, y]) => `- ${n}: ${x} for ${c.proof.head[0].toLowerCase()}, ${y} for ${c.proof.head[1].toLowerCase()}`) : []), ...(c.pic?.[0] === 'pair' && !c.proof && c.f?.id !== 'stage.ready' && c.key !== 'planless' ? [`- ${!c.pic[2] && PIC_SAYS[c.f?.subject] ? PIC_SAYS[c.f.subject] : c.pic[2] ? `${c.pic[2]}: ` : ''}${c.pic[1].map((x) => `${x[0]} ${x[3] ?? x[1]}`).join(', ')}`] : []), ...(c.spots && cut < 1 ? [`- ${c.spots.title}: ${c.spots.bars.map(([n, , , v]) => `${n} ${v}`).join(', ')}`] : [])].join('\n')];
  const causes = c.how?.causes, diagnose = (grove) => [prob ? '1. Investigate' : c.sees === 'cause' ? '1. Check the cause' : '1. Diagnose', blanks(a?.look || 'Read the pull requests behind this and say what each was for.'), readFirst(c, cut), ...(causes ? [`${Q.causes || P0.causes}${causes.some((x) => x[3]) ? ` ${P0.lead}` : ''}`, ...causes.map(([x, sign, , seen, then, , check]) => `- ${x}. ${seen ? `From the report: ${sign} ` : ''}To check, ${check || 'look for it in the pull requests above.'}${then && !prob ? ` If it holds: ${then}` : ''}`)] : []), Q.sources || P0.sources, grove].filter(Boolean).join('\n');
  const steps = () => c.act.length && cut < 3 ? `What the report would suggest, for you to confirm or replace. Don’t do any of it yet: ${c.act.map(([, x]) => x).join(' ')}` : '';
  const whole = (way, grove) => fits(() => [...found(), diagnose(grove), `2. Report\n${Q.report || P0.report}`, [prob ? '3. Propose, only if you confirmed a cause' : '3. Propose', prob ? Q.gate : P0.shape, way?.ask, steps(), `It’s done when ${c.done}.`, P0.propose].filter(Boolean).join('\n'), `4. Once I say yes\n${way?.save ? [way.first, P0.save].filter(Boolean).join(' ') : way?.yes ? `${[way.grove, way.grove ? `If not, ${way.yes}` : way.yes].filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1)).join(' ')} ` : ''}${way?.save ? '' : P0.end}`].join('\n\n'));
  return [['Copy prompt', a?.do ? whole(a.do, a.do.grove || a.do.save ? P0.grove : '') : whole(null)]]; };
// The page groups the cards under the parts of its picture, in the same order: the strategy, then each stage.
// The stage to look at first leads, as it does in the picture. The strategy is next, and the rest are put in order of their scores further down.
const THEMES = [...(start ? [start.id] : []), 'strategy', ...LINE.filter((x) => x.id !== 'out' && x.id !== start?.id).map((x) => x.id), 'rework'];
const frees = (f) => !!f && (f.on === 'kind' || ['repeat', 'rework'].includes(f.type) || ['LIGHTS', 'REWORK', 'PLATFORM'].includes(f.subject));
const themeOf = (f, c) => {
  if (!f) return 'strategy';
  if (['line', 'habit', 'more'].includes(f.on)) return f.subject;
  if (f.on === 'wait' || f.type === 'pile') return 'review';
  if (f.type === 'size') return 'build';
  if (f.type === 'room') return c.about || c.fill?.work ? 'ready' : 'par';
  // Rework has a row of its own. Fixes and upkeep are kinds of work, whose figures sit under Strategy.
  if (f.type === 'rework' || ['REWORK', 'rework'].includes(f.subject)) return 'rework';
  return 'strategy';
};
// What to do runs in one order on every card: settle it, plan it, build it. A card uses the ones it needs.
const STEPS = [['decide', 'Decide'], ['plan', 'Plan'], ['build', 'Build']];
// Whatever a card cites has to explain itself on hover: the work it says to plan, anything it puts in quotation marks, and each piece of the product it names.
const terms = [], cited = new Set();
const inText = (list, name) => list.some((t) => t.toLowerCase().includes(name.toLowerCase()));
const explain = (c, said, at) => {
  const given = c.terms || {}, known = (n) => n in given || NAMED.some((x) => x.toLowerCase() === n.toLowerCase());
  for (const [name, x] of Object.entries(given)) {
    const means = typeof x === 'string' ? x : x?.means;
    if (!means) { errors.push(`${at} terms: "${name}" needs what it means, in plain words`); continue; }
    if (!inText(said, name)) errors.push(`${at} terms: "${name}" is not in this card's words, so nobody could point at it. Write it the way the card says it`);
    if (NAMED.some((n) => n.toLowerCase() === name.toLowerCase())) errors.push(`${at} terms: "${name}" is a name in areas.json, which explains it already. Explain it there, in "covers"`);
    if (wordCount(means) > LIMIT.term) errors.push(`${at} terms: what "${name}" means is ${wordCount(means)} words; the most is ${LIMIT.term}`);
    const old = terms.find((t) => t[0].toLowerCase() === name.toLowerCase()), tip = [claim(means, `${at} terms`), x.quote && `Your strategy: ${quote(x.quote, `${at} terms`)}`].filter(Boolean).join('\n');
    if (old && old[1] !== tip) errors.push(`${at} terms: "${name}" is explained another way on another card. Use the same words`);
    if (!old) terms.push([name, tip]);
  }
  const work = c.fill?.work;
  if (work && /["“”]/.test(work)) errors.push(`${at}: "fill" work is a line from somewhere, in quotation marks. Name the thing to build in plain words, such as "a map of the product", and put the line in "terms"`);
  else if (work && !known(work)) errors.push(`${at}: "terms" needs "${work}": what it is, for someone who has never heard of it, and the strategy "quote" that asks for it when there is one`);
  for (const t of [c.why, ...Object.values(c.notes || {}), c.fill?.outcome]) for (const m of String(t || '').matchAll(/[“"]([^”"]+)[”"]/g)) if (!known(m[1].replace(/[.,?!]+$/, '')) && !known(m[1])) errors.push(`${at}: it cites "${m[1]}" and nothing says what that is. Add it to "terms"`);
  for (const a of A.areas) for (const p of a.pieces || []) if ([p.name, ...(p.also || [])].some((n) => inText(said, n))) cited.add(`${a.id}.${p.id}`);
};
// The stage to start with always has a card, and so does every stage that scores Poor or Fair. Where the story brings none, the kit writes it from the numbers.
const cardOf = { ready: ['stage.ready'], plan: ['stage.plan'], stock: ['stage.stock'], par: ['stage.par', 'room', 'more'], build: ['stage.build'], test: ['stage.test'], review: [scored.review.way === 'ai' ? 'stage.review' : `wait.${scored.review.slow}`], out: ['room'] };
// A part of the product gets an action on rework only if it is still over the target without the one replacement that rewrote the most there. One big planned step is not a habit.
const stillOver = (x) => { const top = Math.max(0, ...(N.rewritten?.latest || []).filter((y) => y.area === x.id).map((y) => y.lines)); return rewrittenState(REDONE, x) === 'bad' && rewrittenState(REDONE, { ...x, p: [x.p[0], x.p[1], x.last ? (100 * Math.max(0, x.lastRewrote - top)) / x.last : 0] }) === 'bad'; };
const KIND_WORDS = { lights: 'Fixes and upkeep', invest: 'Platform work', rework: 'Rework' };
// What took the time from new work, and what didn't: the kinds that are on target, and whether plans were waiting.
const readySays = () => { const key = readyKey(), o = OVER, w = KIND_WORDS[o.id], fine = o.list.filter((x) => x.id === 'invest' && x.id !== o.id && x.by < 1 && x.all >= x.min).map(() => 'Platform work is on target');
  if (key === 'toonew') return { why: 'So little time went on anything else that fixes, updates and platform work may be waiting.' };
  if (key === 'mixcheck') return { why: 'No other kind of work is over its own target, so nothing stands out as the cause.' };
  return { why: `New work got ${r0(N.line.all.fresh)}% of builder time, and the target starts at ${nextLevel('ready')}%.`, start: fine.length ? `${fine[0]}.` : '',
    spots: { title: `Where ${w.toLowerCase()} went ${o.whole ? `over all ${M.days} days` : `in the last ${M.span} days`}, as a share of builder time`, bars: o.parts.slice(0, 5).map((x) => [pieceName(x.id), Math.round(x.share * 10) / 10, 0, `${Math.round(x.share * 10) / 10}%`]) } }; };
const planSays = () => { const R = N.line.all.read; if (!R) return ''; const n = R.from[1] + (R.shut || 0), shut = n ? ` ${n} more ${n === 1 ? 'names' : 'name'} a plan that wasn’t opened.` : '';
  return planGap ? `${R.missing[gapOf.i]} of the ${R.asked[gapOf.i]} plans that ${R.asked[gapOf.i] < R.plans ? 'needed to' : 'were read'} don’t say ${planGap}. Whatever is left out gets decided during the build.` : noneWritten ? `We looked in the repository and behind each link we could open.${shut} If you keep plans somewhere else, this score is too low.` : 'Whatever a plan leaves out gets decided during the build, by the builder or the agent.'; };
const written = new Set((S.cards || []).map((c) => c.finding)), extra = [];
// Plans go over the line in an ordinary week, so it takes two of the last three weeks. And a team with two or more going on most days isn't short of work in progress.
const quiet = (x) => (x.id === 'stock' && scored.stock.over && (N.line.queue?.v || []).slice(-3).filter((v) => v > BM.line.stock.limits[AT][0]).length < 2) || (x.id === 'par' && start?.id !== 'par' && (written.has('pile') || (DIG.par?.once ? 100 - DIG.par.once[0] >= 50 : false)));
for (const x of line[0].stages) { if (x.id === 'out' || !(x.k === 'bad' || x.k === 'near' || x.id === start?.id) || quiet(x) || cardOf[x.id].some((id) => written.has(id))) continue;
  const f = finding[cardOf[x.id][0]]; if (f) extra.push({ finding: f.id, kit: 1, ...(x.id === 'ready' && readySays()), why: (x.id === 'ready' ? readySays().why : x.id === 'plan' ? planSays() : '') || f.why || { review: 'Finished work helps nobody until it merges.', approve: 'Each round of review holds up work that is already built.', merge: 'This work is already approved, so the wait buys nothing.' }[f.subject] }); }
// Review can be fine over the whole window and be getting slower. Each step is held to its own first period, and the one that slowed the most gets the card.
{ const L = BM.line.review.people, W0 = N.waiting, ai = scored.review.way === 'ai', steps = ai ? [['stage.review', [0, 1, 2].map((i) => N.line.p[i]?.whole ?? null), LEVELS?.whole, 0, N.line.p.map((x) => x?.built || 0)]] : MAIN.waits ? (W0?.stages || []).map((s) => [`wait.${s.id}`, s.p, L[s.id], s.id === 'review', s.n || []]) : [];
  const [id, p] = steps.filter(([id, p, levels, first, n]) => levels && finding[id] && slipped({ p, levels, first, n })).sort((a, b) => b[3] - a[3] || b[1][2] / b[1][0] - a[1][2] / a[1][0])[0] || [];
  if (id && start?.id !== 'review' && !written.has(id) && !extra.some((c) => c.finding === id)) { const now = line.at(-1).stages.find((x) => x.id === 'review'), says = ai ? saysTime : saysWork;
    extra.push({ finding: id, kit: 1, recent: 1, last: [now.big, `${now.unit}, in the last ${M.span} days`, now.k, now.label], why: 'Finished work helps nobody until it merges.', fact: { pic: ['pair', [[`First ${M.span} days`, p[0], 0, says(p[0])], [`Last ${M.span} days`, p[2], 1, says(p[2])]], { 'wait.review': 'Until 3 in 4 get a person\u2019s review', 'wait.approve': 'Until 3 in 4 are approved', 'wait.merge': 'Until 3 in 4 merge once approved' }[id] || 'Until 3 in 4 merge once ready'] } }); } }
// Big changes that wait far longer than small ones for a person are a problem of their own.
{ const R = DIG.review, F = finding['wait.review'], size = (R?.size || []).map((v, i) => [SIZES[i][0], v]).filter(([, v]) => v != null), [small, large] = [size[0], size.at(-1)];
  if (F && R && scored.review.slow === 'review' && ['bad', 'near'].includes(scored.review.k) && !finding.size && !EV['stage.build']?.bigbuild && size.length > 1 && large[0] !== SIZES[1][0] && large[1] >= 2 * small[1] && large[1] >= 1) extra.push({ finding: F.id, kit: 1, auto: 'smallwait', last: [saysWork(large[1]), `for ${large[0] === 'Over 1,000' ? 'over 1,000' : large[0]} lines, ${saysWork(small[1]).replace(/ working hours?$/, '')} for ${small[0].replace(/ lines$/, '').replace(/^Up/, 'up')}`, scored.review.k, line[0].stages.find((x) => x.id === 'review').label], why: 'The bigger a pull request, the longer it waits for someone to start.', fact: { pic: ['pair', [[small[0].replace(/ lines$/, ''), small[1], 0, saysWork(small[1])], [large[0], large[1], 1, saysWork(large[1])]], 'Working hours until a person\u2019s review, by lines changed'] } }); }
// Work that comes back far more often when it is big, and a part of the product over the rework target both get an action too, from the figure that shows it.
{ const T = DIG.test?.half, X = DIG.test?.split, B0 = benchmarks(dir, M.repos), lim = B0.kinds?.rewritten?.limits?.[said(dir).stage], has = (id) => written.has(id) || extra.some((c) => c.finding === id);
  if (T && T[0] != null && T[1] != null && X && Math.min(X[0].fixed, X[1].fixed) >= 10 && X[1].per >= 1.5 * X[0].per && finding['stage.test'] && !finding.size && !has('stage.test') && !extra.some((c) => c.auto === 'smallwait')) extra.push({ finding: 'stage.test', kit: 1, auto: 'smaller', why: 'Every fix takes time from new work.', fact: { pic: ['pair', [['Up to 400', T[0], 0, `${T[0]}%`], ['Over 400', T[1], 1, `${T[1]}%`]], 'New work that needed a fix, by lines changed'] } });
  // Nothing to do where the team as a whole is on target in the last period: what “Done when” asks for is already true.
  if (lim && r0(N.rewritten?.p?.[2] ?? 0) > lim[0] && N.rewritten?.areas?.some(stillOver) && finding.rework && ![...written].some((id) => /^rework/.test(id))) extra.push({ finding: 'rework', kit: 1, why: 'This code was replaced within three weeks of merging. Some of that can be planned.' }); }
// New work, and how much of it agents wrote with no person committing. Those take none of anyone's time, so they stay out of each builder's pace too.
const byAgent = (r) => !!P.prs[r[0]]?.byAgent, newOn = (f) => { const l = N.rows.filter((r) => r[4] === 'new' && f(r)); return { fresh: l.length, alone: l.filter(byAgent).length }; };
let noValue = '';
// In a later report every count is at the first report's size. A bet's new work goes by that bet's own size, and what is new can't come to more than what merged.
const HELD = N.size?.held || { all: 1, new: 1, bets: {} }, atSize = (x, k) => ({ ...x, fresh: x.fresh * k, alone: x.alone * k }), betsNew = N.columns.filter((c) => !RESERVED[c.id]).map((c) => atSize(newOn((r) => r[3] === c.id), HELD.bets[c.id] ?? HELD.new)), most = Math.min(1, (M.prs * HELD.all) / (betsNew.reduce((s, x) => s + x.fresh, 0) || 1));
const measured = { note: (t) => { noValue = t; },
  sized: Boolean(N.size?.smaller), plain: Math.min(M.prs * HELD.all, N.rows.filter((r) => r[4] === 'new').length * HELD.new), bets: !hasBets ? [] : N.columns.filter((c) => !RESERVED[c.id]).map((c, i) => ({ share: c.share, want: wanted(c.id), name: c.name, ...atSize(betsNew[i], most) })),
  merged: M.prs * HELD.all, apart: N.rows.filter(byAgent).length * HELD.all, weeks: M.days / 7, fresh: N.line.all.fresh, freshGoal: levelsOf(BM, AT).fresh[1], back: N.line.all.back, judged: M.rework ? N.line.all.judged : 0,
  // Where agents ship a lot alone, what they merge shows how much the team already runs at once.
  rate: N.shipped.overall.perBuilderWeek, shown: MAIN.merges, clear: clearPlans(scored.plan.k, plansLost(N.line.all.read)), slow: DELIVERY.reviews !== 'fine', rules: BM.value }, value = valueOf(measured);
// Most of what the headline says could be added can be each builder getting more merged, while every stage of delivery is on target. No other action covers that, so this one does. More work waits while reviews are over their target.
{ const went = N.line.pace, fell = went?.to === 'down', rate = pct(N.shipped.overall.perBuilderWeek), aim = Math.round(rate * value?.more), taken = ['room', 'pile', 'stage.par'].some((id) => written.has(id) || extra.some((c) => c.finding === id));
  if (value?.more >= 1.1 && !DELIVERY.holds && !taken) {
    finding.more = { id: 'more', type: 'more', on: 'more', subject: 'par', text: `Each builder merges ${pct(N.shipped.overall.perBuilderWeek)} pull requests a week, and would need to merge ${Math.round(100 * (value.more - 1))}% more to reach the total this report says is possible.`, prs: N.rows.filter((r) => P.prs[r[0]]?.period === 2 && r[4] === 'new').sort((a, b) => b[5] - a[5]).slice(0, 8).map((r) => r[0]) };
    // Nobody knows yet what holds the next one up, so the headline doesn’t say either.
    value.parts.at(-1)[2] = value.parts.at(-1)[2].replace(/^Write clearer plans, so more can run at once\./, 'Have each builder run more at once.');
    extra.push({ finding: 'more', kit: 1, auto: fell ? 'fewer' : 'further', why: `To reach ${value.to} pull requests of ${value.open === 'bets' ? 'new work that holds up' : 'new work on your bets'} a week, up from ${value.now}, each builder needs to merge ${Math.round(100 * (value.more - 1))}% more.`, ...(fell && ((now) => now?.big && { last: [String(went.now), `${now.unit}, in a typical one of the last 4 weeks`, now.k, now.label] })(line.at(-1).stages.find((x) => x.id === 'par'))), fact: { bold: String(rate), under: 'pull requests merged per builder a week', pic: fell ? ['pair', [['Weeks before', went.before, 0, String(went.before)], ['Last 4 weeks', went.now, 1, String(went.now)]], 'Pull requests each builder works on in a day, in a typical week'] : ['pair', [['Now', rate, 0, String(rate)], ['Needed', aim, 1, String(aim)]], 'Merged per builder a week'] } }); } }
// The practices around coding agents that this team doesn't have yet. Each is one action, with its own figure and the level to reach.
{ const file = (n) => { const p = join(dir, n); return existsSync(p) ? readJson(p) : null; }, at = join(dir, 'prs.jsonl'), byNum = new Map((existsSync(at) ? readFileSync(at, 'utf8').split('\n').filter(Boolean) : []).map((l) => { const p = JSON.parse(l); return [`${p.repo}#${p.number}`, p]; }));
  const raw = new Map(N.rows.map(([k]) => [k, byNum.get(`${M.repos[P.prs[k].repo]}#${P.prs[k].number}`)]).filter((x) => x[1]));
  for (const h of habits({ rows: N.rows, prs: P.prs, raw, R: N.waiting || DIG.review ? file('reviews.json')?.prs : null, X: file('practices.json'), people: M.people })) {
    h.says = saysHabit(h, M); h.words = h.missing && h.missing.map((x, i, l) => (i && i === l.length - 1 ? ` and ${x}` : i ? `, ${x}` : x)).join('');
    finding[`habit.${h.id}`] = { id: `habit.${h.id}`, type: 'habit', on: 'habit', subject: h.stage, text: `${h.says.bold} ${h.says.under}.`, prs: h.hit.slice(0, BEHIND) };
    extra.push({ finding: `habit.${h.id}`, kit: 1, auto: h.id, habit: h, why: h.says.why, fact: { bold: h.says.bold, under: h.says.under, pic: h.says.pic } }); } }
// What shows an action would help: the two sides next to each other, and where the work it is about sits.
{ const X = DIG.test?.split, at = DIG.test?.bigAt || [], name = (id) => { const [a, p] = id.split('.'); return A.areas.find((x) => x.id === a)?.pieces?.find((x) => x.id === p)?.name; }, both = (label, f, say) => (X.every((x) => f(x) != null) ? [[label, say(f(X[0])), say(f(X[1]))]] : []);
  for (const c of extra) {
    if (['smaller', 'smallwait'].includes(c.auto) && X) { c.proof = { head: ['Up to 400 lines', 'Over 400'], rows: [['Needed a fix within 3 weeks', `${X[0].fixed} of ${X[0].n}`, `${X[1].fixed} of ${X[1].n}`], ...both('Fixes for every 10,000 lines', (x) => x.per, String), ...both('Sent back in review', (x) => x.sent, (v) => `${v}%`), ...both('Until 3 in 4 are ready for review', (x) => x.build, saysTime), ...both('Until 3 in 4 get a person\u2019s review', (x) => x.wait, saysWork)],
        note: Math.min(X[0].fixed, X[1].fixed) < 10 ? `New work over 3 weeks old. Only ${Math.min(X[0].fixed, X[1].fixed)} of the smaller ones needed a fix, so read the first two rows as rough.` : 'New work over 3 weeks old.' }; }
    if (['smaller', 'smallwait'].includes(c.auto) && at.length > 1) c.spots = { title: 'New pull requests over 1,000 lines, out of all the new ones there', key: ['Over 1,000 lines', 'Smaller'], bars: at.map(([id, k, n]) => [name(id), k, id === BIG?.id ? 1 : 0, `${k} of ${n}`]).filter(([n]) => n) }; } }
// The card on new work already says what to do about the kind of work that is most over, so a card on that same kind would say it twice.
if (extra.some((c) => c.finding === 'stage.ready') && Object.values(FILLS).includes(readyKey()) && written.has(OVER.id) && OVER.id !== 'rework') errors.push(`story.json cards: the page writes a card on ${KIND_WORDS[OVER.id].toLowerCase()} itself, as what keeps new work under its target. Leave out your "${OVER.id}" card`);
const hotArea = () => { const l = REDONE ? (N.rewritten?.areas || []) : [], bad = l.filter(stillOver).sort((a, b) => b.time - a.time)[0], near = l.filter((x) => x.time >= JUDGED_TIME).sort((a, b) => b.share - a.share)[0]; return (bad || near)?.name || 'the product'; };
const cards = [...(S.cards || []), ...extra].map((c, i) => {
  const at = `story.json cards[${i}]`;
  const f = c.finding ? finding[c.finding] : null;
  if (c.finding && !f) errors.push(`${at}: finding "${c.finding}" is not in digest.md's findings`);
  if (!c.finding && !c.claim) errors.push(`${at}: needs a "finding" id from digest.md, or a "claim" with the strategy "quote" it rests on`);
  if (!c.finding && c.claim && !c.quote) errors.push(`${at}: a claim that is not one of the findings needs the strategy "quote" it rests on`);
  if (f?.id === 'new') errors.push(`${at}: time on new work has no action of its own, so write cards for what takes the time instead: rework, upkeep, platform work or a piece that keeps being fixed`);
  // A card is about one bet or one part of the product. Two findings cover several, so the card says which with "about".
  const about = c.about || null;
  if (about && f?.type === 'room' && (!column[about] || RESERVED[about])) errors.push(`${at}: "about" is "${about}", which is not a bet in areas.json`);
  else if (about && f?.type === 'loose' && !(N.values[`cell.${about}.NONE.share`] > 0)) errors.push(`${at}: "about" is "${about}", which is not a part of the product with new work on no bet. digest.md lists the ones that are`);
  else if (about && !['room', 'loose'].includes(f?.type)) errors.push(`${at}: "about" goes only on a card for "room", with a bet, or "loose", with a part of the product. Other findings are already about one thing`);
  for (const k of ['title', 'ask', 'decide', 'plan', 'build', 'done', 'causes', 'kit', 'spots', 'proof', 'start'].filter((k) => !c.kit)) if (c[k] != null) errors.push(`${at}: leave out "${k}". The kit writes it, so every report gives the same advice for the same finding. Put what is particular to this team in "fill", "notes" or "cause"`);
  if (c.paused && !['loose', 'outside'].includes(f?.type)) errors.push(`${at}: "paused" goes only on a card for "loose" or "outside"`);
  else if (c.paused && !/^\d{4}-\d\d-\d\d$/.test(c.paused)) errors.push(`${at}: "paused" is the day the founder paused it, such as "2026-05-04". Without a day, leave it out`);
  else if (c.paused && figures('paused', f, c).share === 0) errors.push(`${at}: no work on it has merged since ${c.paused}, so the pause held and there is nothing to act on. Put it in "look"`);
  const key = actionFor(f, c), kit = ACTIONS[key]?.title ? ACTIONS[key] : null;
  if (!kit && !errors.some((e) => e.startsWith(at))) errors.push(`${at}: the kit has no action for "${c.finding}", because there is nothing to fix. Put it in "look"`);
  // Blanks: only the ones this action has, each short, and a name the report knows so it gets its tooltip.
  const blanks = [...new Set(kit ? [...JSON.stringify(kit).matchAll(/\{(\w+)\}/g)].map((m) => m[1]) : [])];
  // Stories written for an older kit name work to plan and add notes to steps. A card that names a problem has neither, so they are left out.
  if (kit) for (const k of Object.keys(c.fill || {})) if (!blanks.includes(k)) delete c.fill[k];
  delete c.started;
  if (kit?.sees === 'problem') delete c.notes;
  const drawn = kit ? { span: String(M.span), ...figures(key, f, c) } : {}, given = { ...(blanks.includes('part') && { part: subjectName(f, c) }), ...drawn, ...c.fill };
  for (const k of Object.keys(c.fill || {})) if (kit && !blanks.includes(k)) errors.push(`${at}: "fill" has "${k}", which this action has no blank for. It has ${blanks.join(' and ') || 'none'}`);
  for (const k of blanks) {
    if (given[k] == null || (given[k] === '' && k !== 'when')) errors.push(ACTIONS.blanks[k] ? `${at}: "fill" needs "${k}". ${ACTIONS.blanks[k]}` : `${at}: the numbers have nothing for "${k}", which its words need. Put this finding in "look"`);
    else if (LIMIT[k] && wordCount(given[k]) > LIMIT[k]) errors.push(`${at}: "fill" ${k} is ${wordCount(given[k])} words; the most is ${LIMIT[k]}`);
  }
  if (c.fill?.part && !NAMED.some((n) => bare(n) === bare(c.fill.part))) errors.push(`${at}: "${c.fill.part}" is not a name in areas.json. Use the bet's or the part's own name, or add these words to its "also" list`);
  const put = (t) => t.replace(/\{(\w+)\}/g, (_, k) => (c.kit || !(k in (c.fill || {})) ? String(given[k] ?? '') : claim(given[k], `${at} fill ${k}`)).replace(/[.\s]+$/, ''));
  // One sentence of the team's own may follow one of the steps.
  if (Object.keys(c.notes || {}).length > 1) errors.push(`${at}: write one note at most, on the step it helps most`);
  const notes = c.notes || {};
  for (const [k, t] of Object.entries(notes)) {
    if (kit && !kit[k] || k === 'title' || k === 'done') errors.push(`${at}: "notes" has "${k}", but this action has no such step. It has ${STEPS.filter(([x]) => kit?.[x]).map(([x]) => x).join(', ')}`);
    if (wordCount(t) > LIMIT.note || /[.!?]["”’]?\s+\S/.test(String(t).trim())) errors.push(`${at}: the "${k}" note is one sentence of up to ${LIMIT.note} words`);
  }
  const act = kit ? STEPS.filter(([k]) => kit[k]).map(([k, label]) => [label, [put(kit[k]), notes[k] && claim(notes[k], `${at} notes ${k}`)].filter(Boolean).join(' ')]) : [];
  if (c.cause && !(Array.isArray(c.cause) && c.cause.length === 3 && c.cause.every((y) => y && typeof y === 'string') && PICTURES.includes(c.cause[2]))) errors.push(`${at}: "cause" is [a likely cause, what you would see if it were true, a picture], and the picture is one of ${PICTURES.join(', ')}`);
  if (!c.why) errors.push(`${at}: needs "why": what the work was, and why it matters`);
  else if (!c.kit && wordCount(c.why) > LIMIT.why) errors.push(`${at}: "why" is ${wordCount(c.why)} words; the most is ${LIMIT.why}`);
  const title = kit ? put(kit.title).replace(/^./, (x) => x.toUpperCase()) : '', ask = kit ? put(kit.ask) : '', done = kit ? put(kit.done) : '';
  if (kit?.sees === 'problem' && c.terms) c.terms = Object.fromEntries(Object.entries(c.terms).filter(([n]) => inText([title, ask, c.why || ''], n)));
  explain(c, [title, ask, c.kit ? c.why : claim(c.why, at), ...act.map((x) => x[1]), done], at);
  // The kit's causes for this action. One of the team's own can take the place of the last.
  const t = kit ? key : '', ways = how(null, t);
  // The causes the data points to come first, marked. One it rules out is left off.
  const usual = ranked(ways?.causes, seenFor(key, f, about), ADVICE.tests, ADVICE[t]?.most);
  const last = usual.findLastIndex((x) => x[5] !== 'means'), mine = Array.isArray(c.cause) ? [...usual.filter((x, i) => i !== last || last < 2), c.cause].sort((x, y) => (x[5] === 'means') - (y[5] === 'means')) : usual;
  const keys = (c.prs || (about && f?.type === 'loose' ? N.rows.filter((x) => x[1] === about && x[3] === 'NONE').sort((x, y) => y[5] - x[5]).slice(0, 5).map((x) => x[0]) : f?.prs) || []).map(String);
  for (const k of keys) if (!P.prs[k]) errors.push(`${at}: ${k} is not a pull request in this run`);
  const q = c.quote ? quote(c.quote, at) : '';
  return { kind: themeOf(f, c), habit: c.habit || null, aim: c.habit?.says.aim || null, auto: c.auto || null, fact: c.fact || null, recent: c.recent || 0, post: kit?.post || null, read: kit?.read || null, last: c.last || null, ask, proof: c.proof || null, spots: c.spots || (f?.id === 'stage.ready' ? readySays().spots : null) || null, key, title, sees: kit?.sees || '', who: kit?.who || 'engineering', date: drawn.date, topic: t, big: f?.big ? show(f.big, N.values[f.big]) : f?.stage ? f.stage.big : '', on: f?.type === 'room' ? about : f && f.on === (hasBets ? 'col' : 'area') ? f.subject : null, about, id: f?.id || null, f,
    how: ways && { ...ways, causes: mine.length ? mine : null }, finding: f ? f.text : claim(c.claim, at), part: given.part || '', start: c.start || (f?.id === 'stage.ready' && readySays().start) || '', fills: f?.id === 'stage.ready' && Object.values(FILLS).includes(key) ? OVER.id : null, why: `${c.kit ? c.why : claim(c.why, at)}${q ? ` Your strategy says ${q}${/[.!?]”$/.test(q) ? '' : '.'}` : ''}`, act, done, keys };
});
for (const [i, c] of cards.entries()) if (c.title && cards.findIndex((x) => x.title === c.title) < i) errors.push(`story.json cards[${i}]: another card already says "${c.title}". Merge them, or say what each one is about`);
// One recommendation, one card. The same action for a second part of the product says nothing new, so the biggest gets the card and its "why" names the next.
for (const [type, what] of [['repeat', 'parts that keep being fixed'], ['rework', 'rework']]) { const same = cards.filter((c) => c.f?.type === type);
  if (same.length > 1) errors.push(`story.json cards: ${same.length} cards are about ${what} (${same.map((c) => c.id).join(', ')}) and give the same advice. Keep the one with the most time, and name the next one in its "why"`); }
if (cards.some((c) => c.id === 'lights') && cards.some((c) => c.f?.type === 'repeat')) errors.push('story.json cards: "lights" and a "repeat" finding give the same advice. Keep the "repeat" card, which answers both');
for (const c of cards) if (c.f?.type === 'repeat' && cards.some((x) => x.id === c.id.replace('repeat', 'rework'))) errors.push(`story.json cards: "${c.id}" and its rework are one plan. Keep one of them`);
{ // What the page leaves out for this team stays out of its last lines too.
  const SPEED = [[MAIN.merges, /^((shipped|open)\.(p\d\.)?(perBuilderWeek|openPerBuilder)|openPerBuilder)$/, 'a figure per builder'], [MAIN.waits, /^(ready\.waited|wait\.)/, 'how long pull requests wait']];
  for (const [at, text] of (S.look || []).map((x, i) => [`look[${i}]`, x])) for (const [, name] of String(text ?? '').matchAll(/\{\{\s*([^}\s]+)\s*\}\}/g)) for (const [shown, names, what] of SPEED) if (!shown && names.test(name) && name in N.values) errors.push(`story.json ${at}: {{${name}}} is ${what}, which the page leaves out for this team. Use a number on where the time went`); }
for (const c of cards) if (c.f?.type === 'repeat' && cards.some((x) => x.id === c.id.replace('repeat', 'outside'))) errors.push(`story.json cards: "${c.id}" says to plan a piece another card says to back or stop. Keep the "outside" card, and write the "repeat" card about the next piece`);
for (const a of A.areas) for (const p of a.pieces || []) if (cited.has(`${a.id}.${p.id}`) && !p.covers) errors.push(`areas.json: a card names ${a.id}.${p.id} "${p.name}", and its tooltip has nothing to say. Give the piece a "covers": what it is, for someone who has never seen the product`);
const fit = Object.fromEntries((S.fit || []).map((x, i) => {
  const at = `story.json fit[${i}]`;
  const c = column[x.bet];
  if (!c || RESERVED[x.bet]) { errors.push(`${at}: bet "${x.bet}" is not in areas.json`); return null; }
  for (const s of x.steps || []) if (!['done', 'open', 'todo'].includes(s.state)) errors.push(`${at}: step state must be done, open or todo`);
  return [x.bet, { says: quote(x.says, at), steps: (x.steps || []).map((s) => [s.text, s.state]) }];
}).filter(Boolean));
const look = (S.look || []).map((t, i) => claim(t, `story.json look[${i}]`));
if (errors.length) failAll(errors, 'story.json');

// ---- The report.
const sh = N.shipped;
const year = M.end.slice(0, 4);
const short = (c) => c.name.replace(/^No bet: (.)/, (_, x) => x.toUpperCase());
const group = (id) => (!RESERVED[id] ? 'bet' : id === 'OUTSIDE' ? 'out' : 'none');
const byLast = (a, b) => b.p[2] - a.p[2];
const NOTE = { NONE: 'New work that builds or changes the product, for no bet you named.', PLATFORM: 'Chosen by the team so later work is faster or safer.', LIGHTS: 'Fixes, updates and upkeep for what is already shipped.', REWORK: 'Fixes that mostly rewrote lines the team had just merged. On a bet\'s work, they count toward that bet.', OUTSIDE: 'Work on parts of the product that no bet covers, with its fixes and upkeep.' };
// How a share moved from the first period to the last: the words, and whether the move is toward the strategy.
// way is 1 when more is good, -1 when more is bad, 0 when it is neither.
const WAY = { NONE: -1, OUTSIDE: -1, LIGHTS: -1, REWORK: -1, PLATFORM: 0, new: hasBets ? 1 : 0, invest: 0, lights: -1, rework: -1 };
const chip = (x, way) => {
  const [a, b, c] = x.p;
  const d = c - a;
  // A move worth marking: 5 points, or 3 points when that is a third of the share, so a small share that halves is not called flat.
  if (Math.abs(d) >= 5 || (Math.abs(d) >= 3 && Math.abs(d) >= Math.max(a, c) / 3)) {
    if (x.confidence === 'noise') return ['No clear trend', 'flat', 'It moved, but not steadily enough to call: a few unusual weeks could account for it.'];
    return [`${d > 0 ? '+' : '−'}${Math.abs(r0(c) - r0(a))} pts`, way === 0 ? 'plain' : d * way > 0 ? 'good' : 'bad'];
  }
  // Back where it started, by way of a middle period well above or below both ends.
  const swing = b > Math.max(a, c) ? b - Math.max(a, c) : b < Math.min(a, c) ? b - Math.min(a, c) : 0;
  if (Math.abs(swing) >= 8) return [swing > 0 ? 'Spiked' : 'Dipped', 'plain', `${r0(b)}% in the middle ${M.span} days, against ${r0(a)}% before and ${r0(c)}% after.`];
  return ['About the same', 'same'];
};
// A bet the founder named a share for moves the right way when it gets closer to that, so more time on one that already has too much is not good news.
const wayOf = (c) => (RESERVED[c.id] ? WAY[c.id] : wanted(c.id) !== null ? Math.sign(Math.abs(c.p[0] - wanted(c.id)) - Math.abs(c.p[2] - wanted(c.id))) * Math.sign(c.p[2] - c.p[0]) : c.gate ? 0 : 1);
// What a name means, shown when the reader points at it.
const tips = { 't.builders': 'People weighted by the time they put into building. Someone who puts in a third as much as a full-timer counts as a third of a builder.',
  't.time': 'Read from commits. Each clock hour in which a person committed is an eighth of a builder-day, up to one day, shared across the pull requests they committed to that day. What they did between commits is not seen, so read these as shares and not as a timesheet.',
  't.rewrote': `Of the lines changed there, the share that replaced or fixed a line merged in the ${M.lookback} days before. Clean-up and new work that builds on recent code are left out.`,
  't.rw.replaced': `New work that changed or removed code merged in the ${M.lookback} days before, without adding much more than it took out. Something just built was built again.`,
  't.rw.fix': `Fixes to code merged in the ${M.lookback} days before.`,
  't.rw.built': `New work that added at least twice what it took out. It changed code merged in the ${M.lookback} days before on the way to building more on top of it.`,
  't.rw.cleanup': `Platform work that took out code merged in the ${M.lookback} days before: a flag, an old path or a one-off script left behind once a change shipped.`,
  't.ready': 'The time from ready for review to added to the product. Time spent as a draft is left out. Nights and weekends are included.',
  't.slow': 'Three in four pull requests got through this step faster, in working hours: 9 to 5 on weekdays.',
  't.pr': 'One change to the code, big or small, added to the product once it is done. Often shortened to PR.', 't.median': 'The middle one: half are bigger and half are smaller.' };
for (const b of A.bets) tips[`c.${b.id}`] = [b.says && `Your strategy: “${b.says}”`, b.covers && `Counted toward it: ${b.covers}`].filter(Boolean).join('\n');
for (const a of A.areas) if (a.covers) tips[`a.${a.id}`] = a.covers;
// Every name a sentence can use for a bet, a part of the product or a piece of work, and the tooltip it opens. `also` holds the founder's other words for it, matched in any case.
const names = [], seen = new Set();
const called = (x, key) => { for (const [n, any] of [[x.name, 0], ...(x.also || []).map((w) => [w, 1])]) if (tips[key] && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); names.push([n, key, any]); } };
for (const b of A.bets) called(b, `c.${b.id}`);
for (const a of A.areas) called(a, `a.${a.id}`);
for (const a of A.areas) for (const p of a.pieces || []) { tips[`p.${a.id}.${p.id}`] = p.covers ? `${p.covers}\nPart of ${a.name}.` : `Part of ${a.name}${a.covers ? `: ${a.covers}` : '.'}`; called(p, `p.${a.id}.${p.id}`); }
terms.forEach(([name, tip], i) => { tips[`x.${i}`] = tip; called({ name, also: [name] }, `x.${i}`); });
for (const k of N.kinds) tips[`k.${k.id}`] = k.id === 'lights' ? `${k.says}\n${N.lightsParts.map((x) => `${x.name}: ${r0(x.share)}%`).join('\n')}` : k.says;
const G = N.agents;
const W = N.waiting; // null when the review times were not downloaded
// What to hold the team's own figures against: published figures, and a healthy level for each kind of work. benchmarks.json names each source.
// Its "peer" is one named company to show beside this team, left out when the team is that company. A run can bring its own benchmarks.json.
const B = benchmarks(dir, M.repos);
// One row for each measure of what shipped: the team, other teams that use AI, the named company, and the healthy level where there is one.
const fullWeeks = sh.weeks.filter((w) => w.full);
const weekly = (key) => fullWeeks.map((w) => w[key]);
const measure = (id, key, value, say, weeks, note = '') => {
  const g = B.groups.find((x) => x.value === key);
  const other = g?.rows.find(([label]) => label === g.withAI)?.[1] ?? null;
  return { id, value, say, weeks, other, others: g ? g.rows.map(([label, v]) => `${label}: ${v}`).join('\n') : '', peer: B.peer?.[key] || null, note };
};
// How each figure was made, a name and a few sentences for each.
// The healthy levels depend on how far along the company is, which the founder settled with the agent before the numbers.
const stage = said(dir).stage || '';
if (S.stage) failAll(['leave out "stage". It goes in ideal.json, with the rest of what the founder told you'], 'story.json');
// The founder's own levels are said to be theirs.
const ownLevels = (B.kinds?.own || []).map((id) => N.kinds.find((k) => k.id === id).name.toLowerCase());

// The size of each finding in its own unit, most often points of builder time. impact.mjs turns it into what the headline could gain.
// Waits and merges take no builder time, so how far they are from healthy places them, and room to grow comes last.
const healthyAt = { kinds: B.kinds?.healthy?.[stage] || {}, waits: B.waits?.limits?.[stage] || {}, merged: B.merged?.limits?.[stage], rewritten: (N.rewritten && B.kinds?.rewritten?.limits?.[stage]) || null };
// Rework is held to the share of changed code that rewrote recent code, and every other kind to its share of time.
const reworkIs = healthyAt.rewritten ? rewrittenIs(healthyAt.rewritten, N.rewritten.share) : '';
const kindOff = (k) => { // For rework, the part of its builder time that is over the target.
  if (k.id === 'rework') return reworkIs && reworkIs !== 'good' ? Math.max(1, (k.share * (N.rewritten.share - healthyAt.rewritten[0])) / N.rewritten.share) : 0;
  const l = healthyAt.kinds[k.id]; return !l || (Math.round(k.share) >= l[0] && Math.round(k.share) <= l[1]) ? 0 : k.hi < l[0] ? l[0] - k.share : k.lo > l[1] ? k.share - l[1] : 0; };
// Where the rewritten code sits, by part of the product and by bet, each with how it stands now.
if (N.rewritten && !N.rewritten.parts) failAll(['numbers.json was made by an older kit, which counted clean-up as rework. Run rework.mjs again, then numbers.mjs, then this. Nothing is downloaded or labelled again'], 'numbers.json');
const reworkWhere = (() => {
  const l = healthyAt.rewritten; if (!l) return null;
  const R = N.rewritten;
  const put = (set) => (x) => ({ ...x, key: `${set}.${x.id}`, state: rewrittenState(l, x) }), areas = R.areas.map(put('a')), bets = R.bets.map(put('c'));
  // Where to start: what is still over the limit in the last period, the one that took the most builder time first. Failing that, what was highest over the window.
  const hot = (list) => list.filter((x) => x.state === 'bad').sort((a, b) => b.time - a.time), was = (list) => list.filter((x) => x.state === 'easing').sort((a, b) => b.share - a.share);
  return { areas, bets, hot: hot(areas).filter(stillOver), hotBets: hot(bets.filter((x) => x.id !== 'NOBET')), was: was(areas) };
})();
// What the rework card says about it: a few words for the card as it lies closed, and a step for when it is open.
const reworkSays = () => {
  const W = reworkWhere; if (!W || !W.areas.length) return {};
  const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`), names = (l) => and(l.map((x) => x.name));
  // The first figure says what it is a share of, and the rest follow it.
  const withShare = (l, of, what) => and(l.map((x, i) => `${x.name} (${show('share', of(x))}${i || !what ? '' : ` ${what}`})`));
  const top = W.hot.slice(0, 3), bets = [...W.hotBets].sort((a, b) => b.p[2] - a.p[2]).slice(0, 3), past = W.was.slice(0, 2), what = 'of the code written there replaced recent code', time = 'of builder time';
  // Each comes with its share of builder time, which says whether it is big enough to be worth the planning.
  const onBets = bets.length ? ` Among your bets: ${withShare(bets, (x) => x.time, time)}.` : '';
  if (top.length) return { start: '', where: `Still over the target in the last ${M.span} days: ${withShare(top, (x) => x.time, time)}.${onBets}` };
  // A borderline part is over the healthy level too, only not by enough to need action, so the card names it and never says that nothing is over.
  const near = W.areas.filter((x) => x.state === 'near').sort((a, b) => b.time - a.time).slice(0, 3);
  if (near.length) return { where: `Just over the target${near.every((x) => x.last >= JUDGED_LINES.period) ? ` in the last ${M.span} days` : ''}: ${withShare(near, (x) => x.time, time)}.${onBets}` };
  return { where: `No part of the product is over the target in the last ${M.span} days.${past.length ? ` Over the ${M.days} days it was highest in ${withShare(past, (x) => x.share, what)}.` : ''}${onBets}` };
};
// The words the page's flag stands for: needing action when a kind is more than the margin from its level, below or above average inside it.
const kindSays = (k) => ({ 'bad-low': 'too low', 'bad-high': 'too high', low: 'close, a little low', high: 'close, a little high' })[kindIs(healthyAt.kinds[k.id], B.kinds?.margin || 0, k.id === 'new' ? k.share : k.lo, k.id === 'new' ? k.share : k.hi, k.share)];
const waitOff = (s) => { const l = healthyAt.waits[s.id]; const v = Math.round(s.slow); return !l || v <= l[0] ? 0 : v <= l[1] ? 1 : 2; };
const merges = pct(N.shipped.overall.perBuilderWeek);
const mergesOff = !healthyAt.merged || merges >= healthyAt.merged[0] ? 0 : merges >= healthyAt.merged[1] ? 1 : 2;
// Healthy, and still under half of the exceptional level: the biggest gain there is, so it leads.
const roomUnder = B.merged?.exceptional ? B.merged.room ?? B.merged.exceptional / 2 : null;
const farOff = roomUnder != null && merges < roomUnder;
// How far others have got: Grove, where the report compares with it, and the highest rate a team has published.
const others = B.merged?.best ? `${B.peer?.perBuilderWeek ? `${B.peer.name} merges ${B.peer.perBuilderWeek}, and the` : 'The'} highest published rate is ${B.merged.best.perWeek} or more.` : '';
const daysOf = Object.fromEntries(N.rows.map((r) => [r[0], r[5]]));
const theBets = N.columns.filter((c) => !RESERVED[c.id] && !c.gate);
const evenBet = theBets.reduce((s, c) => s + c.share, 0) / (theBets.length || 1); // what each bet would get if they shared their time evenly
// What reaching the next level would change, for a card on a stage. A small gap is a small gain, whichever stage it is on.
function lineImpact(c) {
  const f = c.f, T = N.line.all, id = f.subject, steps = { bad: 14, near: 10 }; // A step's gain has no size of its own, so it is never called High.
  if (['smaller', 'smallwait'].includes(c.auto) && DIG.test?.split) { const [a, b] = DIG.test.split; return [5, 'line', `${b.fixed} of the ${a.fixed + b.fixed} changes that needed a fix were over 400 lines.`]; }
  if (f.on === 'wait') { const s = N.waiting.stages.find((x) => x.id === id); return [[0, 10, 14][waitOff(s)], 'line', waitOff(s) ? `Every pull request a person reviews goes through this. At the target, 3 in 4 take ${goalOf(f)} or less, not ${saysHours(s.slow)}.` : 'This step has no score under Room to grow.']; }
  const to = nextLevel(id), k = f.stage.k, off = k === 'bad' || k === 'near';
  if (id === 'ready' && c.fills) { const can = Math.min(Math.max(0, to - r0(T.fresh)), Math.max(1, r0(OVER.by))); return [can, 'line', `Getting ${KIND_WORDS[OVER.id].toLowerCase()} to target would free about ${can}% of builder time. New work is ${to - r0(T.fresh)} points short of its range.`]; }
  if (id === 'ready' && c.key === 'toonew') return [r0(T.fresh) - to, 'line', `New work is ${r0(T.fresh) - to} points over the top of its range.`];
  if (id === 'ready') return [Math.max(0, to - r0(T.fresh)), 'line', off ? `Reaching the target would move ${to - r0(T.fresh)}% of builder time to new work.` : ''];
  if (id === 'plan' && c.key === 'findplans') return [0, '', ''];
  if (id === 'plan' && T.read) { const gap = Math.max(0, to - T.read.share), n = Math.round((gap * T.read.of) / 100); return [(gap * T.fresh) / 100, 'line', `At ${to}%, about ${n} more of the ${T.read.of} projects of new work would start from a clear plan.`]; }
  if (id === 'stock' && off) return [steps[k], 'line', f.stage.over ? `${f.stage.big} of plans are waiting, and past ${to} they start going stale.` : `At the target, builders have at least ${WEEK(to)} of plans to pick from, not ${f.stage.big}.`];
  if (id === 'test' && off) { const gap = T.back - to; return [gap, 'line', `At ${to}%, about ${Math.max(1, Math.round((gap * T.judged) / 100))} fewer of the ${T.judged} pull requests of new work would need a fix.`]; }
  if (id === 'par' && off) return [steps[k], 'line', `At the target, each builder works on ${to} pull requests in a day, not ${T.perDay}.`];
  if (id === 'build' && off) return [steps[k], 'line', `At the target, 3 in 4 builds are ready for review within ${to} hours, not ${r0(T.build)}.`];
  if (id === 'review' && off) return [steps[k], 'line', 'It holds up every pull request.'];
  return [0, 'line', 'Not a problem today: how much further the team could go.'];
}
function impact(c) {
  const f = c.f;
  if (!f) { const t = (100 * c.keys.reduce((s, k) => s + (daysOf[k] || 0), 0)) / M.builderDays; return [t, t >= 1 ? 'time' : '']; }
  if (c.recent) return [4, 'line', `It slipped in the last ${M.span} days.`];
  if (f.on === 'more') return [0, 'line', ''];
  // A practice has no measured size, so it gets no impact label, and practices keep the order habits.mjs lists them in.
  if (c.habit) return [0, 'habit', c.habit.says.gain];
  if (f.on === 'line' || f.on === 'wait') return lineImpact(c);
  if (f.type === 'pile' || f.type === 'size') return [5, 'every'];
  if (f.type === 'room') return mergesOff ? [5 * mergesOff, 'every'] : [farOff ? 14 : -1, 'room'];
  const x = (f.on === 'kind' ? N.kinds : f.on === 'area' ? N.areas : N.columns).find((y) => y.id === f.subject);
  const moved = x ? Math.abs(x.p[2] - x.p[0]) : 0;
  if (f.type === 'rework' && f.on === 'kind' && !kindOff(x) && reworkWhere?.hot.length) { const hot = new Set(reworkWhere.hot.map((y) => y.id)); return [(100 * sumDays(N.rows.filter((r) => hot.has(r[1]) && r[4] === 'rework'))) / M.builderDays, 'time']; }
  if (f.on === 'kind') return [Math.max(kindOff(x), ['grew', 'shrank'].includes(f.type) ? moved : 0), 'time'];
  if (f.type === 'repeat') return [f.time, 'time'];
  if (['rework', 'outside'].includes(f.type) && f.on === 'area') return [f.time, 'time'];
  if (f.type === 'loose' && c.about) return [N.values[`cell.${c.about}.NONE.share`], 'time'];
  // A bet already moving toward its ideal has only what is left to gain.
  if (f.type === 'ideal' || (f.type === 'thin' && wanted(f.subject) !== null)) { const gap = (v) => (x.share < wanted(f.subject) ? 1 : -1) * (wanted(f.subject) - v); return [Math.max(0, Math.min(gap(x.share), gap(x.p[2]))), 'time']; }
  if (f.type === 'spread') return [f.parts ? f.parts.reduce((s, y) => s + y[1], 0) : x.share - evenBet, 'time'];
  if (f.type === 'thin') return [Math.max(0, evenBet - x.share), 'time'];
  if (f.type === 'order') return [Math.max(0, N.columns.find((y) => y.id === f.id.split('.')[2]).share - x.share), 'time'];
  return [['grew', 'shrank'].includes(f.type) ? moved : x.share, 'time'];
}
// Review that was slow over the whole window, and in the last period is fine and at least twice as fast: the action says so, and asks for a check before a change.
{ const now = DELIVERY.eased; if (now) for (const c of cards) if (c.kind === 'review') { c.eased = 1; c.why = `In the last ${M.span} days this was already ${now.label}: ${now.big.replace(' ', '\u00a0')} ${now.unit}. Check that it has held before you change anything.`; } }
cards.forEach((c, i) => { [c.size, c.unit, c.gain] = impact(c); c.was = i; });
// The card on more work at once says what comes first.
{ const first = DELIVERY.holds === 'review' ? 'Speed up reviews first, or finished work will wait longer.' : 'Bring fixes down first, or more work will mean more of them.';
  if (DELIVERY.holds) for (const c of cards) if (c.kind === 'par' && !c.habit && c.key !== 'parallellater') c.why = c.why ? `${c.why} ${first}` : first; }
cards.forEach((c, i) => {
  // What is already easing has little left to gain, however much time it took.
  if (['settled', 'stopped'].includes(c.key) || c.eased || (['less', 'thin', 'next'].includes(c.key) && seenFor(c.key, c.f, c.about)?.catching)) { c.full = c.size; c.moving = 1;
    // Held to a split, the size is already only what is left, so a gap that is still wide keeps it.
    if (c.f?.type !== 'ideal') c.size = Math.min(c.size, 4); } });
const lost = plansLost(N.line.all.read), unread = (c) => !c.unit || (c.kind === 'plan' && lost);
const parWaits = !!DELIVERY.holds || line[0].stages.find((x) => x.id === 'review')?.edge === 'Poor'; // More at once has to wait for something else first.
// What each card could add to the headline, or whose gain it shares. Null when the report has no headline, or nothing left for it to add.
const gains = impactOf(cards.map((c) => ({ key: c.key, kind: c.kind, type: c.f?.type, about: c.about, size: c.size, habit: !!c.habit, eased: !!c.eased || !!c.recent, unread: unread(c), whole: c.f?.on !== 'area', short: c.f?.type === 'ideal' && column[c.f.subject].share < wanted(c.f.subject) })), measured,
  { scored, parWaits });
if (gains) { cards.forEach((c, i) => { c.worth = gains[i]; }); cards.forEach((c) => { if (c.worth.as != null) c.shares = cards[c.worth.as]; }); }
// Where to start: the card that could add the most, when it is High or Medium. With no headline it is the lowest score that has a card resting on something found. Otherwise the stage with the lowest score keeps it.
const off = (c) => ['bad', 'near'].indexOf(scored[c.kind]?.k);
const lowest = start, first = gains ? cards.filter((c) => c.worth.band < 2).sort((a, b) => b.worth.share - a.worth.share || a.was - b.was)[0] || null
  : cards.filter((c) => !c.habit && !c.eased && !unread(c) && off(c) >= 0 && !(c.kind === 'par' && parWaits)).sort((a, b) => off(a) - off(b) || (b.kind === lowest?.id) - (a.kind === lowest?.id) || a.was - b.was)[0] || null;
if (first) {
  const x = first.f?.on === 'col' ? column[first.f.subject] : null, part = first.part || subjectName(first.f, first), want = x ? wanted(first.f.subject) : null, cap = (t) => t[0].toUpperCase() + t.slice(1);
  start = { id: first.kind !== 'strategy' ? first.kind : hasBets && (x || !part) ? 'bets' : 'parts', mark: 'Start here' };
  const says = first.kind === 'rework' ? 'Too much new code gets replaced within weeks.' : first.kind !== 'strategy' ? (first.key === 'smaller' ? 'Big pull requests hold the work up.' : saysStart(start, scored)) : x && want !== null ? `${x.name} got ${r0(x.share)}%, not the ${want}% you expected.` : first.topic === 'repeat' ? `${cap(part)} needs more fixes than usual.` : first.topic === 'unplaced' && part ? `${cap(part)} took time that no bet covers.` : '';
  line[0].start = start;
  line[0].say = [line[0].say[0], says].filter(Boolean);
}
// A period with little builder time behind it can't say where the time goes: one pull request would swing it. Counts of pull requests still stand.
const LITTLE = 10, periodDays = [0, 1, 2].map((p) => sumDays(N.rows.filter((r) => P.prs[r[0]]?.period === p))), thin = [false, ...periodDays.map((d) => d < LITTLE)];
line.forEach((l, i) => { if (!thin[i]) return; const d = Math.round(periodDays[i - 1]);
  l.say = [`${d < 1 ? 'Under one builder-day' : `Only about ${d} builder-day${d === 1 ? '' : 's'}`} of work merged in these ${M.span} days, too little to say where the time went.`];
  l.stages = l.stages.map((s) => (s.id === 'ready' ? { id: s.id, k: 'none', label: 'Not scored', big: '\u2013', unit: 'too little builder time to judge' } : s)); });
// Work agents did with no person committing takes none of the time. Where it is a quarter or more of what merged, the top of the page says so.
const alone = [null, 0, 1, 2].map((p) => { const l = N.rows.filter((r) => p === null || P.prs[r[0]]?.period === p); return l.length ? Math.round((100 * l.filter((r) => P.prs[r[0]].byAgent).length) / l.length) : 0; });
// Past months say what was weakest then. Only the whole period says where to start.
line.slice(1).forEach((l) => { l.start = null; });
// The themes run in the order of the page's two questions. The one to start with leads.
// After it and the strategy, the lowest score comes first, and work's own order settles a tie.
const lead = first ? first.kind : start?.id; if (lead && lead !== THEMES[0]) THEMES.unshift(...THEMES.splice(THEMES.indexOf(lead), 1));
if (lead !== 'strategy') THEMES.splice(1, 0, ...THEMES.splice(THEMES.indexOf('strategy'), 1));
const scoreOf = (t) => ['bad', 'near'].indexOf(t === 'rework' ? reworkIs : scored[t]?.k), later = THEMES.splice(lead && lead !== 'strategy' ? 2 : 1), worst = (t) => (scoreOf(t) < 0 ? 2 : scoreOf(t));
THEMES.push(...later.map((t, i) => [t, i]).sort(([a, i], [b, j]) => worst(a) - worst(b) || i - j).map(([t]) => t));
// More at once only adds to the queue while reviews are Poor, so it waits until last.
if (scored.review.k === 'bad' && lead !== 'par') THEMES.push(...THEMES.splice(THEMES.indexOf('par'), 1));
// So does a plan score that rests on plans nobody could find.
if (lost && THEMES.includes('plan')) THEMES.push(...THEMES.splice(THEMES.indexOf('plan'), 1));
// Habits keep the order they had. Everything else in delivery goes by what is closest to merged.
const wasAt = [...THEMES];
THEMES.splice(0, THEMES.length, ...finishFirst(THEMES, { lead, rank: worst, holds: DELIVERY.holds }));
const themeAt = (t) => THEMES.indexOf(t);
const startsWith = (c) => c === first || (!!start && !!cardOf[start.id]?.includes(c.id));
const isRework = (c) => c.f?.type === 'rework';
// What a card could add, and what that rests on. The opened card says it in full.
const BANDS = ['High impact', 'Medium impact', 'Low impact'], bandOf = (c) => c.worth?.band ?? null, FROM = value?.open === 'bets' ? 'new work that holds up' : 'new work on your bets', ADDS = value ? Math.round((value.to - value.now) * 10) / 10 : 0;
// Why two cards share one gain, in the few words an opened card has room for.
const saysBoth = (c) => (c.shares.kind === 'strategy' ? 'That bet\u2019s time could come from here' : ['strategy', 'rework', 'ready'].includes(c.kind) ? 'It\u2019s part of the same builder time' : c.kind === 'test' ? 'Both are about the same fixes' : 'Either could be what holds builders back');
const saysImpact = (c) => {
  if (c.habit) return ['', c.gain];
  const w = c.worth, own = c.unit === 'line' && c.gain && !c.gain.startsWith('Not a problem') ? c.gain : c.unit === 'time' && (c.full ?? c.size) >= 1 ? `Up to ${r0(c.full ?? c.size)}% of builder time is at stake${c.moving ? ', and it is already moving the right way' : ''}.` : '';
  if (w?.hi) return [saysMore(w, value.now, ADDS), `${saysRange(w, value.now, ADDS, FROM)}${own ? ` ${own}` : ''}`];
  if (c.shares) return ['', own];
  return ['', own];
};
// The biggest gains come first, whichever part of the page they are about, and the headings say how big. The one to start with is always at the top. Then come the cards that share a gain above, the small gains, what the headline can't see, and habits last.
const placeOf = (c) => (c.habit ? 6 : unread(c) && !c.shares ? 5 : !gains ? 0 : c.shares ? (bandOf(c.shares) < 2 ? 2 : 3) : bandOf(c) != null ? [0, 1, 3][bandOf(c)] : 4), groupOf = (c) => (gains || placeOf(c) > 4 ? [BANDS[0], BANDS[1], 'Helps the actions above', BANDS[2], 'Good hygiene', 'Worth checking', 'Habits worth adding'][placeOf(c)] : 'Lowest scores first'), worthOf = (c) => c.worth?.share || 0;
const top = first || (start && cards.find((c) => !c.habit && startsWith(c))) || null;
cards.sort((a, b) => (b === top) - (a === top) || placeOf(a) - placeOf(b) || worthOf(b.shares || b) - worthOf(a.shares || a) || !!a.shares - !!b.shares || (a.habit ? wasAt.indexOf(a.kind) - wasAt.indexOf(b.kind) : themeAt(a.kind) - themeAt(b.kind)) || b.size - a.size || a.was - b.was);
// The picture marks the same stage, so its card carries the mark when every card is Low.
if (top) start.card = cards.indexOf(top);
// The first card of the first three themes is shown whole, and so is every card on the stage to start with. The rest are a line each until they are opened.
const FULL = 3, leads = cards.filter((c, i) => cards.findIndex((x) => x.kind === c.kind) === i);
const whole = cards.filter((c) => leads.slice(0, FULL).includes(c) || startsWith(c));
[...whole, ...cards.filter((c) => !whole.includes(c)).sort((a, b) => cards.indexOf(a) - cards.indexOf(b))].slice(Math.max(FULL, whole.length)).forEach((c) => { c.brief = 1; });
// Rework is one finding for the team and one for each part with the most of it, and a card on any of them answers it.
// A part that keeps being fixed is where the time on keeping the lights on goes, so its card answers that.
const rests = (c, id) => c.id === id || c.fills === id || (id === 'lights' && c.f?.type === 'repeat') || (id === 'rework' && isRework(c));
const cardFor = (id) => { const i = cards.findIndex((x) => rests(x, id)); return i < 0 ? null : i; };
const awayFrom = (id) => (wanted(id) === null ? 'good' : judgeIt(column[id], wanted(id)));
const has = (id) => cards.some((x) => x.on === id || (x.f?.on === 'col' && x.f.subject === id));
// Time a bet got beyond its ideal is where the time for a bet short of it comes from, so one card, on the short one, answers both.
const shortBet = hasBets ? N.columns.find((c) => awayFrom(c.id) === 'low' && has(c.id)) : null;
const cardOn = (id) => { const i = cards.findIndex((x) => x.on === id); return i >= 0 ? i : hasBets && shortBet && awayFrom(id) === 'high' ? cards.findIndex((x) => x.on === shortBet.id) : null; };
const offCard = () => cardOn('NONE') ?? cardOn('OUTSIDE') ?? ((i) => (i < 0 ? null : i))(cards.findIndex((c) => c.f?.type === 'outside')) ?? (ideal?.none != null && judgeIt(N.nobet, ideal.none) === 'high' ? cardFor('lights') ?? cardFor('invest') : null);
// What the page marks as off for this stage has to come with something to do about it.
{ const bare = [];
  const covered = (id) => (id === 'new' ? cards.some((c) => frees(c.f) || c.id === 'stage.ready') : cards.some((c) => rests(c, id)));
  const at = (B.stages || []).find((s) => s.id === stage)?.name || 'this company';
  for (const k of N.kinds) if (kindOff(k) && !(k.id === 'invest' && kindSays(k) === 'close, a little low') && !covered(k.id)) bare.push(`the page marks ${k.name.toLowerCase()} as ${k.id === 'rework' ? `over the target for ${at}: ${r0(N.rewritten.share)}% of code written replaced recent code` : `${kindSays(k)} for ${at}`}, and no card says what to do about it. ${k.id === 'new' ? 'Write one for what takes its time: "rework", "lights", "invest" or a "repeat"' : `Write one for the finding "${k.id}"${k.id === 'rework' ? ', or for each part of the product with the most of it' : ''}`}`);
  for (const s of MAIN.waits ? W.stages : []) if (waitOff(s) === 2 && !covered(`wait.${s.id}`)) bare.push(`the page marks "${s.name}" as needing action for ${at}, and no card says what to do about it. Write one for the finding "wait.${s.id}"`);
  if (MAIN.merges && mergesOff === 2 && finding.room && !covered('room')) bare.push(`the page marks merges per builder as needing action for ${at}, and no card says what to do about it. Write one for the finding "room"`);
  // A section the main page leaves out marks nothing, so a card on it is only for what needs action. A wait that is healthy is stopped below, with the rest.
  if (!MAIN.merges && mergesOff !== 2) for (const c of cards) if (['room', 'pile'].includes(c.f?.type)) bare.push(`the card "${c.title}" rests on a figure per builder, which the main page leaves out for this team and which does not need action for ${at}. Leave the card out`);
  if (!MAIN.waits) for (const c of cards) if (c.f?.on === 'wait' && waitOff(W.stages.find((s) => s.id === c.f.subject)) === 1) bare.push(`the card "${c.title}" rests on where pull requests wait, which the main page leaves out for this team, and that step does not need action for ${at}. Leave the card out`);
  if (finding.size && !covered('size')) bare.push('the page marks the median pull request as too big, and no card says what to do about it. Write one for the finding "size"');
  if (shortBet) for (const c of cards) if (c.f?.type === 'ideal' && awayFrom(c.f.subject) === 'high') bare.push(`the card on ${column[c.f.subject].name} and the one on ${shortBet.name} are the same move: time goes from one to the other. Keep the one on ${shortBet.name}, and say in its "why" or "decide" note where the time comes from`);
  for (const c of N.columns) if ((awayFrom(c.id) === 'low' || (awayFrom(c.id) === 'high' && !N.columns.some((x) => awayFrom(x.id) === 'low'))) && !has(c.id)) bare.push(`${c.name} is too ${c.share < wanted(c.id) ? 'low' : 'high'} against what the founder expected, and no card says what to do about it. Write one for the finding "ideal.${c.id}"`);
  if (ideal?.none != null && judgeIt(N.nobet, ideal.none) === 'high' && offCard() === null) bare.push('work on no bet is over what the founder expected, and no card says what to do about it. Write one for the finding "loose"');
  // And the other way round: a card that rests on a number this stage calls healthy is stale, most often after the stage or a healthy level changed.
  // It stays when it has another job: freeing time while new work is too low, or answering work on no bet that is over the founder's ideal.
  const newLow = N.kinds.some((k) => k.id === 'new' && kindOff(k)), range = ([lo, hi]) => (hi >= 100 ? `${lo}% or more` : lo <= 0 ? `${hi}% or less` : `${lo} to ${hi}%`);
  // The lowest stage always has a card, which the kit writes itself, even when a card on something else is the place to start.
  cards.forEach((c, i) => { const k = N.kinds.find((x) => x.id === c.id && x.id !== 'new'), s = (W?.stages || []).find((x) => `wait.${x.id}` === c.id);
    if (k?.id === 'rework' && reworkIs === 'good' && !reworkWhere?.hot.length && !newLow && offCard() !== i) bare.push(`cards[${i}] rests on rework, and ${r0(N.rewritten.share)}% of code written replaced recent code, which is healthy for ${at} (${healthyAt.rewritten[0]}% or less). Move it to "look" or drop it`);
    if (k && healthyAt.kinds[k.id] && !kindOff(k) && !newLow && offCard() !== i) bare.push(`cards[${i}] rests on ${k.name.toLowerCase()} at ${r0(k.share)}%, which ${k.share < healthyAt.kinds[k.id][0] || k.share > healthyAt.kinds[k.id][1] ? 'is too close to healthy to call' : 'is healthy'} for ${at} (${range(healthyAt.kinds[k.id])}). Move it to "look" or drop it`);
    if (s && healthyAt.waits[s.id] && !waitOff(s) && !startsWith(c) && !cardOf[lowest?.id]?.includes(c.id) && !c.recent) bare.push(`cards[${i}] rests on "${s.name}", which scores ${line[0].stages.find((y) => y.id === 'review').slow === s.id ? 'no worse than Room to grow' : 'Room to grow or better'} for ${at}. Move it to "look" or drop it`); });
  if (bare.length) failAll(bare, 'story.json');
  // Every closed card leads with its figure (`bold`), says under it what the figure is (`under`), and gives what to hold it against in one sentence (`say`).
  const HELD = { review: 'to a person\u2019s review', approve: 'in review before approval', merge: 'from approved to merged' };
  const firstLast = (name, [a, , b]) => (r0(a) === r0(b) ? `${name} was ${r0(a)}% in both the first ${M.span} days and the last.` : `${name} went from ${r0(a)}% in the first ${M.span} days to ${r0(b)}% in the last.`);
  const stepsOf = (c) => (fit[c.about]?.steps.length > 1 && fit[c.about].steps.some((x) => x[1] === 'todo') ? fit[c.about].steps : null), waiting = (l) => l.filter((x) => x[1] === 'todo').length;
  const partOf = (f) => { const [, a, p] = f.id.split('.'); return A.areas.find((x) => x.id === a).pieces.find((x) => x.id === p).name; };
  for (const c of cards) { const f = c.f; [c.say, c.bold, c.under] = [c.finding, c.big, '']; if (!f) continue;
    if (c.fact) { [c.bold, c.under, c.say, c.pic] = [c.fact.bold || '', c.fact.under || '', '', c.fact.pic]; continue; }
    if (f.on === 'line') { const d = f.stage.digs?.find((y) => y.card) || f.stage.digs?.find((y) => y.bars); [c.bold, c.under, c.say] = [f.stage.big, f.stage.unit, '']; c.pic = d ? ['pair', d.bars, ...(d.says ? [d.says] : [])] : ['steps', f.subject];
      // New work is short because something else took the time. The card is about that, so its figure is too.
      const took = f.subject === 'ready' && OVER.id && FILLS[OVER.id] === c.key ? N.kinds.find((x) => x.id === OVER.id) : null;
      if (took) { [c.bold, c.under] = [show('share', took.share), `of builder time went on ${KIND_WORDS[took.id].toLowerCase()}`]; if (d) c.pic[1] = d.bars.map((x) => [x[0], x[1], x[0] === took.name ? 'off' : 0, x[3]]); }
      continue; }
    const k = f.on === 'kind' && f.type === f.subject && N.kinds.find((x) => x.id === f.subject), it = (f.on === 'area' ? N.areas : N.columns).find((x) => x.id === f.subject);
    c.under = /^(grew|shrank)$/.test(f.type) || f.big.endsWith('.p3') ? `of the last ${M.span} days` : f.on === 'wait' ? 'of the time from ready to merged' : c.big.endsWith('%') ? 'of builder time' : '';
    if (k) { const [min, max] = healthyAt.kinds[k.id] || []; c.bold = show('share', k.share); c.under = `of builder time on ${k.name[0].toLowerCase()}${k.name.slice(1)}`;
      // Rework's card leads with the figure its flag comes from, so the number, its drawing and the healthy level are all the same measure.
      if (k.id === 'rework' && healthyAt.rewritten) { [c.bold, c.under, c.say] = [show('share', N.rewritten.share), 'of code written replaced recent code', `The target for ${at} is ${healthyAt.rewritten[0]}% or less. Rework took ${show('share', k.share)} of builder time.`];
        // The title names the part with the most of it, so the card leads with that part's figure.
        const top = reworkWhere?.hot[0];
        if (top) { [c.bold, c.under, c.say] = [show('share', top.p[2]), `of the code written in ${top.name} in the last ${M.span} days replaced recent code`, `The target for ${at} is ${healthyAt.rewritten[0]}% or less. Across the product it was ${show('share', N.rewritten.share)}.`]; c.named = [top.name, top.key]; c.lead = r0(top.p[2]); }
        // The figure is for the whole team, so the card also says where it is highest.
        Object.assign(c, reworkSays()); }
      else c.say = kindOff(k) ? `The target for ${at} is ${max >= 100 ? `${min}% or more` : min <= 0 ? `${max}% or less` : `${min} to ${max}%`}.` : firstLast(`Time on ${k.name[0].toLowerCase()}${k.name.slice(1)}`, k.p); }
    else if (f.on === 'wait') { const w = N.waiting.stages.find((x) => x.id === f.subject); if (Math.round(w.slow) < 1) continue; const [n, ...unit] = saysHours(w.slow, 'working ').split(' '); [c.bold, c.under] = [n, `${unit.join(' ')} ${HELD[w.id]}`];
      c.say = ''; }
    else if (f.type === 'room' && c.about) { const l = stepsOf(c), b = column[c.about], n = l && waiting(l);
      if (l) [c.bold, c.under, c.say] = [String(n), `of ${l.length} steps for ${b.name} ${n === 1 ? 'has' : 'have'} not started`, ''];
      else [c.bold, c.under, c.say] = [show('share', b.share), `of builder time on ${b.name}`, wanted(b.id) === null ? '' : `You expected ${wanted(b.id)}%.`]; }
    else if (f.type === 'rework') { c.named = [partOf(f), `p.${f.id.split('.').slice(1).join('.')}`]; [c.bold, c.under, c.say] = [show('share', f.time), `of builder time on rework in ${c.named[0]}`, `All rework took ${show('share', N.kinds.find((x) => x.id === 'rework').share)}.`]; }
    else if (f.type === 'loose' && c.about) { const a = A.areas.find((x) => x.id === c.about); c.named = [a.name, `a.${a.id}`]; [c.bold, c.under, c.say] = [show('share', N.values[`cell.${a.id}.NONE.share`]), `of builder time on new work in ${a.name}`, 'No bet covers it.']; }
    else if (f.type === 'room') { c.under = 'pull requests merged per builder a week'; c.say = B.peer ? `${B.peer.name} merges ${B.peer.perBuilderWeek}.` : c.say; }
    else if (f.type === 'size') { c.under = 'lines in the median pull request'; c.say = `Reviewers miss more past ${B.size.limit}.`; }
    else if (f.type === 'pile') c.under = 'pull requests open at once per builder';
    else if (f.type === 'shipped') c.under = 'pull requests merged per builder a week';
    else if (f.type === 'repeat') { const p = f.big.split('.'), a = A.areas.find((x) => x.id === p[1]), name = a.pieces.find((x) => x.id === p[2]).name, late = (f.lead.match(/(none|\d+) of them in the last/) || [])[1];
      c.named = [name, `p.${p[1]}.${p[2]}`];
      [c.bold, c.under, c.say] = [String(f.meter[0]), `of ${f.meter[1]} pull requests were fixes`, late ? `${late === 'none' ? 'None' : late} of the ${f.meter[0]} fixes came in the last ${M.span} days.` : '']; }
    else if (f.type === 'loose') { c.under = 'of builder time on new work that fits no bet'; c.say = firstLast('Time on new work that fits no bet', it.p); }
    else if (f.type === 'outside' && f.on === 'area') { c.named = [partOf(f), `p.${f.id.split('.').slice(1).join('.')}`]; [c.bold, c.under, c.say] = [show('share', f.time), `of builder time on ${c.named[0]}`, `All work outside the strategy took ${show('share', column.OUTSIDE.share)}.`]; }
    else if (f.type === 'outside') { c.under = 'of builder time outside the strategy'; c.say = firstLast('Time on work outside the strategy', it.p); }
    else if (f.type === 'thin') { c.under = `of builder time on ${it.name}`; c.say = firstLast(`Time on ${it.name}`, it.p); }
    else if (/^(grew|shrank)$/.test(f.type) && it) { c.under = `of the last ${M.span} days on ${it.name}`; c.say = `Time on ${it.name} went ${f.type === 'grew' ? 'up' : 'down'} from ${r0(it.p[0])}% in the first ${M.span} days.`; }
    else if (f.type === 'ideal') c.under = `of builder time on ${it.name}`;
    else if (f.type === 'order') { c.under = `of builder time on ${it.name}`; const lo = N.columns.find((x) => x.id === f.id.split('.')[2]); c.say = `${it.name} is listed ahead of ${lo.name}, which got ${show('share', lo.share)}.`; }
    else if (f.type === 'spread' && f.on === 'split') { c.under = `of builder time on ${it.name}`; c.say = `${it.name} got the most of any bet.`; } }
  // The founder's own ideal is what a card about a bet is held against, when they gave one.
  if (ideal) for (const c of cards) { const f = c.f; if (!f || f.on !== 'col') continue; const want = wanted(f.subject);
    if (want !== null) c.say = ['thin', 'ideal'].includes(f.type) ? `You expected ${want}%.` : `${c.say} You expected ${want}%.`;
    else if (f.type === 'loose' && ideal.none !== null) c.say = `All work on no bet took ${show('share', N.nobet.share)}. You expected ${ideal.none}%.`; }
  // The name in what the figure counts explains itself on hover, as it does in the tables.
  for (const { f, ...x } of cards) { if (!f || !x.under) continue; const card = cards.find((y) => y.f === f && y.under === x.under), k = f.on === 'kind' && N.kinds.find((y) => y.id === f.subject), it = (f.on === 'area' ? N.areas : N.columns).find((y) => y.id === f.subject);
    const named = k ? [`${k.name[0].toLowerCase()}${k.name.slice(1)}`, `k.${k.id}`] : f.type === 'loose' ? ['new work that fits no bet', 'c.NONE'] : it ? [it.name, `${f.on === 'area' ? 'a' : 'c'}.${it.id}`] : null;
    if (!card.named && named && x.under.endsWith(named[0])) card.named = named; }
  // The graphic a card draws, from the same figures: a scale, 100 squares, bars, a trend, or a dot for each pull request.
  const bets = N.columns.filter((c) => !RESERVED[c.id]), bars = (list, ...lit) => ['bars', list.map((x) => [x.name, r0(x.share), lit.includes(x.id) ? 1 : 0, ...(ideal && Object.keys(ideal.bets).length ? [wanted(x.id)] : [])])];
  const all = (id) => r0(N.kinds.find((x) => x.id === id).share);
  for (const card of cards) { const f = card.f; if (!f || f.on === 'line' || card.fact) continue;
    const kindId = f.on === 'kind' && f.type === f.subject && f.subject;
    if (kindId === 'rework' && healthyAt.rewritten) card.pic = ['scale', 'rework', card.lead ?? r0(N.rewritten.share)];
    else if (kindId) card.pic = ['scale', kindId, r0(N.kinds.find((x) => x.id === kindId).share)];
    else if (f.type === 'rework') card.pic = ['part', r0(f.time), all('rework'), 'rework'];
    else if (f.type === 'loose' && (ideal?.none != null || card.about)) card.pic = ['off', card.about ? r0(N.values[`cell.${card.about}.NONE.share`]) : r0(column.NONE.share), r0(N.nobet.share), ideal?.none ?? null];
    else if (f.type === 'outside' && f.on === 'area') card.pic = ['out', r0(f.time), r0(N.nobet.share), ideal?.none ?? null];
    else if (f.type === 'loose' || f.type === 'outside') card.pic = ['squares', r0(N.columns.find((x) => x.id === f.subject).share)];
    else if (f.type === 'order') card.pic = bars(bets, f.subject, f.id.split('.')[2]);
    else if (f.type === 'thin' || f.type === 'ideal' || (f.type === 'spread' && f.on === 'split')) card.pic = bars(bets, f.subject);
    else if (f.type === 'spread' && f.parts) card.pic = ['bars', f.parts.map(([n, v], i) => [n, r0(v), i ? 0 : 1])];
    else if (f.type === 'grew' || f.type === 'shrank') card.pic = ['trend', f.trend.map(r0), ...(f.on === 'col' && wanted(f.subject) !== null ? [wanted(f.subject)] : [])];
    else if (f.type === 'repeat') card.pic = ['dots', ...f.meter];
    else if (f.on === 'wait') card.pic = ['waits', f.subject];
    else if (f.type === 'room') { const l = stepsOf(card); card.pic = l ? ['dots', waiting(l), l.length, 'Not started', 'Started or done'] : card.about ? bars(bets, card.about) : ['rate']; }
    else if (f.type === 'size') card.pic = ['size', N.shipped.overall.medianLines]; }
  // Where the wait that sets the score has got worse of late, the card says so: it is what the founder is deciding about now.
  { const now = line.at(-1).stages.find((x) => x.id === 'review'), rank = ['bad', 'near', 'good', 'great'], c = cards.find((x) => x.f?.id === `wait.${scored.review.slow}`);
    if (c && !c.recent && now.slow === scored.review.slow && rank.indexOf(now.k) >= 0 && rank.indexOf(now.k) < rank.indexOf(scored.review.k)) c.why += ` It was ${now.big} in the last ${M.span} days.`; }
  // More time on a bet whose code keeps being replaced buys less, so its card says to settle the plan first.
  // A bet can look short of time because agents did its work alone, which takes none.
  for (const c of cards) if (['ideal', 'thin'].includes(c.f?.type) && awayFrom(c.f.subject) !== 'high') { const l = N.rows.filter((r) => r[3] === c.f.subject), by = l.filter((r) => P.prs[r[0]].byAgent).length; if (by >= 3 && by * 4 >= l.length) c.why += ` Agents wrote ${by} of its ${l.length} pull requests with no person committing, and those take no builder time, so read this as people\u2019s time only.`;
}
  for (const c of cards) { const x = ['ideal', 'thin'].includes(c.f?.type) && awayFrom(c.f.subject) !== 'high' && reworkWhere?.bets.find((b) => b.id === c.f.subject); if (x && x.state === 'bad' && x.p[2] >= 2 * healthyAt.rewritten[1]) c.why += ` ${r0(x.p[2])}% of its code was replaced in the last ${M.span} days, so find out why before you plan more.`; }
  const unsaid = cards.filter((c) => c.bold && !c.under).map((c) => `card "${c.title}": its figure, ${c.bold}, has nothing under it to say what it is`);
  if (unsaid.length) failAll(unsaid, 'story.json'); }
// A bet away from what the founder expected is shown beside the others first, since that is where its time went or came from.
for (const c of cards) if (['ideal', 'thin'].includes(c.f?.type) && c.pic?.[0] === 'bars' && c.pic[1].length > 1 && c.pic[1].some((x) => x[3] != null)) c.versus = { title: 'Builder time on each bet, against what you expected', bars: c.pic[1].filter((x) => x[1] || x[3]).map(([n, v, on, want]) => [n, v, on, want]).sort((x, y) => y[1] - x[1]) };
// The chart that shows the figure an action rests on. A trend is drawn week by week with what to hold it against, anything else from the figures its measure already draws. The split by part of the product comes under it.
const showOf = (c) => { const f = c.f, [kind, list, says] = c.pic || [], W = N.line.weeks || {}, enough = (l) => (l || []).filter((v) => v != null).length >= 3, went = N.line.pace, steps = BM.line.review.people;
  const PAR = 'Pull requests each builder works on in a day, by week';
  if (c.auto === 'fewer' && enough(W.par)) { const to = W.par.length - went.left; return { week: 'par', title: PAR, at: [went.before, `${went.before} before`], lit: [to - 4, to], key: [`Last 4 weeks: ${went.now}`, `Weeks before: ${went.before}`] }; }
  if (c.auto === 'further') return { week: 'out', title: 'Pull requests merged per builder, by week', at: [list[1][1], `${list[1][3]} needed`] };
  if (f?.id === 'stage.par' && enough(W.par)) return { week: 'par', title: PAR, at: [LEVELS.par[1], 'On target from here'] };
  if (f?.on === 'wait' && (kind === 'waits' || c.recent) && steps[f.subject]) return { week: f.subject, title: `${{ review: 'Working hours until 3 in 4 get a person\u2019s review', approve: 'Working hours until 3 in 4 are approved', merge: 'Working hours until 3 in 4 merge once approved' }[f.subject]}, by week`, at: [steps[f.subject][1], `On target up to ${steps[f.subject][1]}`] };
  if (f?.id === 'stage.stock' && enough(N.line.queue?.v)) return { week: 'stock', title: 'Weeks of planned work ready to start, by week', at: [LEVELS.stock[1], 'On target from here'] };
  if (kind !== 'pair' || (c.habit && c.spots)) return null;
  const dig = f?.on === 'line' && (f.stage.digs?.find((y) => y.card) || f.stage.digs?.find((y) => y.bars)), title = dig?.title || says;
  return title ? { title, bars: list, ...(dig?.tip && { tip: dig.tip }) } : null; };
for (const c of cards) { c.spots = partsOf(c); c.show = showOf(c); c.options = prompts(c); c.behind = behindOf(c); if (c.f?.type === 'repeat' && c.sees === 'problem') c.covered = coveredSay(coveredBy(c.f)); }
// People paste these into their agent, so they stay short.
const long = cards.flatMap((c) => c.options.filter(([, x]) => Buffer.byteLength(x) > 4000).map(([l]) => `card "${c.title}": what its "${l}" button sends is over 4,000 bytes. Shorten its why, decide, plan or build`));
if (long.length) failAll(long, 'story.json');
// The head of each group: the part of the picture it is about, and what to aim for there.
const themes = (() => {
  const words = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
  // The head of a group says the level to reach, and its cards say how, so the two never say the same thing.
  const within = (h, unit = 'hour') => (h ? `${h} ${unit}${h === 1 ? '' : 's'}` : 'an hour'), slowStep = scored.review.slow, people = BM.line.review.people[slowStep]?.[1];
  const AIM = { stock: scored.stock?.over ? `Keep no more than ${nextLevel('stock')} weeks of plans waiting` : `Keep at least ${WEEK(nextLevel('stock'))} of plans ready to build`, ready: scored.ready.over ? `Bring new work under ${nextLevel('ready')}% of builder time` : `Get new work to at least ${nextLevel('ready')}% of builder time`, plan: `Start ${nextLevel('plan')}% of new work from a clear plan`, par: `Have each builder work on ${nextLevel('par')} pull requests a day`, build: `Have builds ready for review within ${within(nextLevel('build'))}`, test: `Keep fixes to ${nextLevel('test')}% of new work or less`, rework: `Keep replaced code at ${REDONE?.[0] ?? 5}% or less`,
    review: scored.review.way !== 'ai' && people ? { review: `Give every pull request a person’s review within ${within(people, 'working hour')}`, approve: `Approve reviewed work within ${within(people, 'working hour')}`, merge: `Merge approved work within ${within(people, 'working hour')}` }[slowStep] : `Merge finished work within ${within(BM.line.review.limits[AT]?.review[1])}` };
  const make = {
    strategy: () => { if (!hasBets) { const list = [...N.areas].sort((a, b) => b.share - a.share); return { title: 'Say what the time should go on', say: `${list[0].name} got the most time, with ${show('share', list[0].share)} of it.` }; }
      const bets = N.columns.filter((c) => !RESERVED[c.id]), off = (way) => bets.filter((c) => awayFrom(c.id) === way), low = off('low'), high = off('high'), given = ideal && Object.keys(ideal.bets).length;
      // Close to the total the founder wants, what is left is how it is shared out.
      const goal = ideal?.none != null ? 100 - ideal.none : null, close = goal !== null && ['good', 'near'].includes(against(M.onBets, goal)) || (goal !== null && M.onBets > goal);
      // With an ideal to measure from: how far under each bet is, and what is far enough over to give it the time.
      const by = (share, want) => Math.abs(r0(share) - want), loose = ideal?.none != null && r0(100 - M.onBets) - ideal.none >= 3 ? [`work on no bet (${by(100 - M.onBets, ideal.none)} points over)`] : [];
      const from = given ? [...high.map((c) => `${c.name} (${by(c.share, wanted(c.id))} points over)`), ...loose] : [];
      const got = low.length && from.length ? `${words(low.map((c) => `${c.name} (${by(c.share, wanted(c.id))} points under)`))} ${low.length > 1 ? 'need' : 'needs'} more time. It can come from ${words(from)}` : [high.length && `${words(high.map((c) => c.name))} got more time than you expected`, low.length && `${words(low.map((c) => c.name))} got less`].filter(Boolean).join(', and ');
      return { title: !close ? 'Put more time on your bets' : low.length || high.length ? 'Redistribute time between your bets' : 'Keep your time on your bets', say: `${got ? '' : goal === null ? `${r0(M.onBets)}% of builder time went on your bets. The other ${100 - r0(M.onBets)}% fits no bet.` : `${r0(M.onBets)}% went on your bets, and you expected ${goal}%.`}${got ? `${got}${low.length && !high.length && !from.length ? ' time than you expected' : ''}.` : ''}` }; },
  };
  const at = (id) => LINE.findIndex((x) => x.id === id), used = THEMES.filter((t) => cards.some((c) => c.kind === t)), first = used.find((t) => LINE[at(t)]?.group === 'Delivery');
  return used.map((id) => (id === 'strategy' ? { id, step: HOME, ...make.strategy() } : id === 'rework' ? { id, step: 'Output', name: 'Rework', to: 'st-rework', title: AIM.rework } : { id, step: id === 'ready' ? HOME : LINE[at(id)].group, stage: at(id), title: AIM[id], ...(id === first && { proof: ADVICE.room.short }) }));
})();
// What the top of the page says the same team could do. It is about the whole window, so a period keeps its own headline.
// Apostrophes in the page's own words are curly everywhere, wherever the words come from.
const curly = (x) => (typeof x === 'string' ? x.replace(/(\w)'(\w)/g, '$1’$2') : x);
const method = [
  ['Numbers and judgement', `Every figure is computed by the report's scripts from GitHub's record of merged pull requests, their commits and their reviews. An agent named the parts of the product, labelled each pull request and wrote the findings, which quote those figures by name so none is typed by hand.`],
  ['Builder time', `An estimate from commits, not time tracking. Each clock hour in which a person committed counts as an eighth of a builder-day, up to one a day, shared across the pull requests they committed to that day: about ${show('builderDays', M.builderDays)} here. It counts the same whether they or an agent wrote the code. Reviewing, planning and work that never merged are not seen, so read the figures as shares, not as a timesheet.`],
  ['Builders', `People weighted by their builder-days, so nobody has to say who builds part time. Full time is the median of the more active half of the team, leaving out anyone with under a tenth of the busiest person’s days. ${M.people === 1 ? 'One person built here' : M.builders === M.people ? `All ${M.people} people here count as full-time builders.` : `The ${M.people} people here count as ${show('builders', M.builders)} builders.`}${MAIN.merges ? '' : M.people === 1 ? ', so the page gives no figure per builder.' : ` With fewer than ${STEADY.people} people who each built a third or more of full time, the page gives no figure per builder.`}${M.people === 1 && MAIN.merges ? '.' : ''}`],
  ...(G.prs || G.withPerson ? [['People and agents', `Agents are recognised from commit authors and co-authors, so one that leaves no trace there is not seen. A pull request with no commit by a person counts in everything that merged and in the pull requests worked on in a day, and adds no builder time.${G.prs ? ` Here ${G.prs} ${G.prs === 1 ? 'was' : 'were'} written that way, in about ${r0(G.hours)} hours of agent time.` : ''}`]] : []),
  ['Labels', `An agent sorted every pull request by part of the product${hasBets ? ', bet' : ''} and kind of work, from its title, description and changed files${M.tickets >= 10 ? ', and the ticket or project it names' : ''}. These are judgements.${(M.jobs || []).map((j) => ` “${j.name}” was sorted as a whole: its ${j.prs} pull requests, ${r0(j.share)}% of builder time, count as ${KINDS[j.kind].toLowerCase()}.`).join('')}${M.judged >= 1 ? ` For ${r0(M.judged)}% of builder time, the work counts toward a bet because the agent judged what it was for, not because the strategy names it.` : ''}${M.byProject ? ' Work the tracker ties to one project was placed as a whole, by what the project was for.' : ''}${M.agreement ? ` A second labeller sorted ${M.agreement.prs} of them separately and agreed on kind of work for ${M.agreement.kind}% and on part of the product for ${M.agreement.area}%. That checks the labelling inside this report. It does not check how the parts of the product were drawn${hasBets ? ' or which bet each was sorted under' : ''}, and another run can draw those differently.` : ''}${M.parts ? ` The parts of the product are the last report's${M.parts.added ? `, with ${M.parts.added} added` : ''}${M.parts.gone.length ? `${M.parts.added ? ' and' : ', with'} ${M.parts.gone.length} dropped` : ''}, so the two can be read side by side.` : ''}${hasBets && !M.byProject && M.tickets >= 50 ? ` ${M.tickets}% of pull requests name a project or ticket, so placing work by project, a setting, would leave less to judgement.` : ''}${M.ignored.length ? ` Tags from ${M.ignored.map((x) => ({ issues: 'GitHub issues', keys: 'ticket keys' })[x] || x[0].toUpperCase() + x.slice(1)).join(', ')} were ignored.` : ''} Every pull request and its labels are in The pull requests behind the report.`],
  ['Changes', `A change from the first ${M.span} days to the last is marked when it is 5 points or more, or 3 points and at least a third of the share, and keeps its direction when the team's weeks are resampled. Shares are rounded, so a group can differ by a point from the sum of its rows.`],
  ['Rework', M.rework ? `${N.rewritten ? 'Measured two ways. As time: fixes' : 'Fixes'} where at least half the removed lines had merged in the ${M.lookback} days before. That rests on which pull requests were labelled fixes, so ${N.rewritten ? 'it is rough' : 'read it as a rough share'}.${hasBets ? ' On a bet, it counts toward that bet.' : ''}${N.rewritten ? ` As code: of every line changed, the share that replaced or fixed a line merged in the ${M.lookback} days before, here ${r0(N.rewritten.share)}% of ${N.rewritten.lines.toLocaleString('en-US')} lines, and the target is held to it. Two things that also change recent code are left out, because they are not rework: clean-up, which is platform work taking out what a change left behind (${r0(N.rewritten.parts.cleanup)}%), and new work that added at least twice what it took out, so it was building on what had just merged (${r0(N.rewritten.parts.built)}%). With them it is ${r0(N.rewritten.all)}%. Which pull requests are clean-up or fixes rests on the labels. Rewrites inside a pull request before it merged are not counted.${reworkWhere ? ` Where the rework is gives that share for each part of the product${hasBets ? ' and each bet' : ''} beside its share of builder time, flagged by its last ${M.span} days. One with under ${JUDGED_LINES.window.toLocaleString('en-US')} changed lines or under ${JUDGED_TIME}% of builder time gets no flag.` : ''}` : ''}` : 'Not separated from other fixes, because no copy of the code was available to check lines against.'],
  ['Pull requests', `Size is lines added and removed, without lockfiles and generated code. Left out: bots that update versions (${M.left.depBots}), roll-ups of other pull requests (${M.left.rollups})${M.left.noPerson ? ` and pull requests with no person behind them (${M.left.noPerson})` : ''}.`],
  ...(W && (W.stages.length || cards.some((x) => x.id === 'pile')) ? [['Waiting', `${W.stages.length ? `Read from the ${W.reviewed.toLocaleString('en-US')} pull requests that someone other than the author approved, from ready for review to merged, with time as a draft left out.${MAIN.waits || M.reviewed == null ? '' : ` That is ${r0(M.reviewed)}% of what merged, under the ${REVIEWED}% it takes to say where the team’s work waits, so it has no section above.`} Each wait is counted in working hours, 9 to 5 on weekdays by the clock most of the team’s commits were made on. Where the time went counts nights and weekends too. A review counts when a person gives it, not a bot, and approved means the first approval. ${B.waits?.source || ''} ` : ''}${cards.some((x) => x.id === 'pile') ? `Open at once is counted at noon on each weekday, drafts included, and stops counting a pull request after ${FORGOTTEN} days. ${B.openSource || ''}` : ''}`.trim()]] : []),
  ['Scores', `Every measure in Planning, Delivery and Output is scored for a company of this size, on four levels: Poor, Fair, Room to grow and Exceptional. New work, under ${HOME}, and Plans ready to build have a range to be in instead, so each is Poor, Fair or On target. A score comes only from the figure at the top of its measure, and what is under Behind it explains that figure without changing it. ${hasBets ? 'Strategy shows how your bets stand against the time you expected, or new work when that is further off. ' : 'Builder time shows the score of new work. '}Planning and Delivery show the score of their lowest measure, and Output shows the score of what each builder merges. Start here marks the action that would change the most: High impact before Medium. Where two are level, the lowest score comes first. When no action is over Low, it marks the lowest score, or with nothing Poor or Fair, Next marks the stage closest to Fair. A stage with too little to go by gets no score.`],
  ...(value ? [['What your team could ship', `${value.open ? `${B.value[value.open]} ` : ''}${B.value.source}`]] : []),
  ...shownStages(N.line).filter((x) => B.line[x.id]?.source).map((x) => [x.name, B.line[x.id].source]),
  ...(B.kinds?.source ? [[B.kinds.title, B.kinds.source]] : []),
  ['Other teams', [B.merged?.source, B.size?.source, ...B.groups.map((g) => g.source), B.peer?.note].filter(Boolean).join(' ')],
  ...(B.note ? [['Limits', B.note]] : []),
];
// Every repository that was read, with what it held, most first. One owner's repositories go by their short names.
const held = M.repos.map((r, i) => [r, M.repos.length > 1 ? N.rows.filter((x) => x[0].startsWith(`${i + 1}-`)).length : N.rows.length]);
const oneOwner = M.repos.length > 1 && new Set(M.repos.map((r) => r.split('/')[0])).size === 1;
const repos = held.sort((a, b) => b[1] - a[1]).map(([r, n]) => [oneOwner ? r.split('/')[1] : r, n]);
const aWeek = (p, a, b) => show('perBuilderWeek', p.prs / ((diffDays(a, b) + 1) / 7));
const shipRow = (label, p, a, b) => (MAIN.merges ? [label, show('prs', p.prs), show('builders', p.builders), show('perBuilderWeek', p.perBuilderWeek), p.medianLines] : [label, show('prs', p.prs), aWeek(p, a, b), p.medianLines]);
const hoursCell = (h, kind = '') => saysHours(h, kind).replace('under', '<');
// The same shares for the whole window and for each period, so the page can show any one of them. Each list runs whole window first, then the periods in order.
const inWhen = (i) => (r) => !i || (P.prs[r[0]].period === i - 1), totals = PERIODS.map((i) => N.rows.filter(inWhen(i)).reduce((t, r) => t + r[5], 0) || 1);
const cut = (i, pick) => pct((100 * N.rows.filter((r) => inWhen(i)(r) && pick(r)).reduce((t, r) => t + r[5], 0)) / totals[i]), four = (x) => [x.share, ...x.p];
// The share a bet shows first, and with a lot of work by agents alone, both of them.
const sharesOf = (c) => ({ share: four(c).map(r0), time: four(c).map(r0), merged: c.merged.map(r0) });
const midweek = (w) => P.periods.findIndex((p) => addDays(w.start, 3) >= p.start && addDays(w.start, 3) <= p.end);
const kindsIn = PERIODS.map((i) => kindShares(N.rows.filter(inWhen(i)).map((r) => [r[4], r[5]]))), kindOf4 = (k) => kindsIn.map((x) => x[k.id]);
const when = {
  prs: [M.prs, ...sh.periods.map((p) => p.prs)].map((n) => n.toLocaleString('en-US')), builders: [sh.overall, ...sh.periods].map((p) => show('builders', p.builders)),
  weeks: fullWeeks.map(midweek),
  bets: hasBets ? Object.fromEntries(N.columns.filter((c) => !RESERVED[c.id]).map((c) => [c.id, { ...sharesOf(c), mix: PERIODS.map((i) => N.kinds.map((k) => cut(i, (r) => r[3] === c.id && r[4] === k.id))), is: wanted(c.id) === null ? null : PERIODS.map((i) => judgeIt(c, wanted(c.id), i)) }])) : null,
  off: hasBets ? { ...sharesOf(N.nobet), mix: PERIODS.map((i) => N.kinds.map((k) => cut(i, (r) => RESERVED[r[3]] && r[4] === k.id))), is: ideal?.none == null ? null : PERIODS.map((i) => judgeIt(N.nobet, ideal.none, i)) } : null,
  areas: Object.fromEntries(N.areas.map((a) => [a.id, { share: four(a).map(r0), cols: PERIODS.map((i) => N.cols.map((c) => { const v = cut(i, (r) => r[1] === a.id && r[3] === c); return v < 0.5 ? 0 : r0(v); })) }])),
  kinds: Object.fromEntries(N.kinds.map((k) => [k.id, kindOf4(k)])),
  // The pieces of the product that took the most fixes, and what upkeep was made of.
  fixed: PERIODS.map((i) => N.pieces.map((p) => [p.name, i ? p.fixesBy[i - 1] : p.fixes, i ? '' : p.prs]).filter((x) => x[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 5)),
  upkeep: PERIODS.map((i) => N.lightsParts.map((x) => [x.name, r0(four(x)[i])])),
  // What goes into each share, so Behind it can show the sum: builder-days, pull requests and lines of code.
  sums: PERIODS.map((i) => { const l = N.rows.filter(inWhen(i)), all = l.reduce((t, r) => t + r[5], 0), days = (f) => +l.filter(f).reduce((t, r) => t + r[5], 0).toFixed(all < 100 ? 2 : 1), S = i ? N.shipped.periods[i - 1] : N.shipped.overall, [from, to] = i ? [P.periods[i - 1].start, P.periods[i - 1].end] : [M.start, M.end];
    return { days: days(() => true), n: l.length, fresh: days((r) => r[4] === 'new'), bets: hasBets ? N.columns.filter((c) => !RESERVED[c.id]).map((c) => [c.name, days((r) => r[3] === c.id), l.filter((r) => r[3] === c.id).length]) : null, parts: Object.fromEntries(N.areas.map((a) => [a.id, days((r) => r[1] === a.id)])),
      code: [l.filter((r) => COUNTED.includes(r[11])).reduce((t, r) => t + r[8], 0), l.reduce((t, r) => t + r[9], 0)], out: [S.prs - S.alone, S.builders, +((diffDays(from, to) + 1) / 7).toFixed(3), S.alone, S.counted == null || r0(S.counted) >= S.prs ? 0 : r0(S.counted)] }; }),
  shipped: PERIODS.map((i) => { const l = N.rows.filter(inWhen(i)), of = (f) => r0((100 * l.filter(f).length) / (l.length || 1)); return { kinds: N.kinds.map((k) => [k.name, of((r) => r[4] === k.id)]), bets: hasBets ? [...N.columns.filter((c) => !RESERVED[c.id]).map((c) => [c.name, of((r) => r[3] === c.id)]), ['Not on a bet', of((r) => RESERVED[r[3]])]].filter(([, v]) => v) : null }; }),
};
if (value) line[0].say = value.say;
// One line beside Output, and only when size changes what it means. It never says the team did less.
const FAIR = 'A small fix can be as much work as a big change, so this isn\u2019t a mark against smaller pull requests.', Z = N.size, some1 = (v) => show('perBuilderWeek', v);
const bySize = !MAIN.merges || !Z ? null : Z.smaller
  ? { say: `${some1(sh.overall.real)} merged, equal to ${some1(sh.overall.perBuilderWeek)} in your first report`, tip: `Your pull requests are smaller now: ${Z.lines} changed lines on average, and ${Z.first.lines} in your first report (${nice(Z.first.from)} to ${nice(Z.first.to)}).\nSplitting the same work into more of them would raise the count, so this counts them at that first size. ${FAIR}` }
  : onlySmaller(sh.periods) && Z.each[2] <= (1 - APART) * Z.each[0] ? { say: 'More pull requests now, but smaller ones', tip: `First ${M.span} days: ${some1(sh.periods[0].real)} merged per builder a week, ${Z.each[0]} changed lines each on average.\nLast ${M.span} days: ${some1(sh.periods[2].real)} merged, ${Z.each[2]} lines each.\nThe code merged didn\u2019t grow with the count, so this isn\u2019t marked Improving. ${FAIR}` } : null;
const report = {
  // What a later report counts by, kept in the page too, for a founder who only has the page.
  size: Z?.own || null, bySize,
  hasBets, value, tool: S.tool ? String(S.tool) : null, repos, dates: `${nice(M.start)} – ${nice(M.end)} ${year}`, days: M.days, span: M.span, pdates: P.periods.map((p) => p.label), when,
  line: { at: line, stages: shownStages(N.line).map(({ id, name, short: s, group: g, reads, asks, matters }) => ({ id, name, short: s, group: id === 'ready' ? HOME : g, reads: !!reads, asks, matters: matters || '', note: B.line[id]?.note || '', card: themes.some((t) => t.id === id) ? id : null })), limits: levelsOf(B, stage), weeks: N.line.weeks, ...(N.line.queue && { queue: { from: N.line.queue.from, v: N.line.queue.v } }) },
  // Who wrote what merged: a builder with an agent, a builder with no agent named, and agents alone. For the whole window, then each period.
  who: [null, 0, 1, 2].map((p) => { const l = N.rows.map((r) => P.prs[r[0]]).filter((x) => p === null || x.period === p), solo = l.filter((x) => x.byAgent).length, by = l.filter((x) => x.withAgent && !x.byAgent).length; return [by, l.length - by - solo, solo]; }),
  soloDays: M.days, soloWeeks: G.prs ? fullWeeks.map((w) => (w.prs ? r0((100 * w.who[1]) / w.prs) : 0)) : null, soloKinds: G.prs >= 20 ? G.kinds.map(([name, n]) => [name, r0((100 * n) / G.prs)]) : null,
  thin, rated: [MAIN.merges, ...MAIN.mergesBy], alone, aloneWeek: [sh.overall, ...sh.periods].map((p) => (p.alone ? (p.aloneWeek < 0.95 ? 'under 1' : String(r0(p.aloneWeek))) : '')), split: hasBets ? [r0(M.onBets), 100 - r0(M.onBets)] : null,
  basis: { builderDays: r0(M.builderDays).toLocaleString('en-US'), people: M.people, prs: M.prs.toLocaleString('en-US') },
  rows: hasBets ? N.columns.map((c) => [c.id, short(c), r0(c.share), group(c.id), c.gate ? 1 : 0, fit[c.id]?.steps || [], c.p.map(r0), chip(c, wayOf(c)), cardOn(c.id)])
    : [...N.areas].sort((a, b) => b.share - a.share).map((a) => [a.id, a.name, r0(a.share), 'area', 0, [], a.p.map(r0), chip(a, 0), cardOn(a.id)]),
  // What kind of work each bet's time went on, as shares of all builder time in the order of `kinds`.
  off: hasBets ? [N.nobet.p.map(r0), chip(N.nobet, -1), offCard()] : null,
  // The same row by kind of work, whether the founder placed the work outside the strategy or it fits no bet.
  offMix: hasBets ? N.kinds.map((k) => pct((100 * N.rows.filter((r) => RESERVED[r[3]] && r[4] === k.id).reduce((s, r) => s + r[5], 0)) / M.builderDays)) : null,
  ideal: ideal && { bets: Object.fromEntries(Object.entries(ideal.bets).map(([id, v]) => [id, [v, judgeIt(column[id], v)]])), none: ideal.none === null ? null : [ideal.none, judgeIt(N.nobet, ideal.none)] },
  mix: !hasBets ? {} : Object.fromEntries(N.columns.filter((c) => !RESERVED[c.id]).map((c) => [c.id, N.kinds.map((k) => pct((100 * N.rows.filter((r) => r[3] === c.id && r[4] === k.id).reduce((s, r) => s + r[5], 0)) / M.builderDays))])),
  agents: G.prs || G.withPerson ? { alone: r0(G.prShare), withPerson: r0(G.withPersonShare), kinds: G.kinds.map(([name, n]) => [name, r0((100 * n) / G.prs)]) } : null,
  names,
  tips: Object.fromEntries(Object.entries({ ...tips, ...Object.fromEntries(Object.entries(NOTE).map(([k, v]) => [`c.${k}`, hasBets ? v : tips[`k.${HOLDS[k]}`]])) }).map(([k, v]) => [k, curly(v)])),
  cards: cards.map((card) => [card, saysImpact(card), groupOf(card), card.shares ? cards.indexOf(card.shares) : null, card.shares && saysBoth(card)]).map(([{ keys, habit: _h, recent: _r, fact: _f, key, on, about, id, f, size, unit, gain, part, fills, auto, was, finding: _, big, about: _a, full: _full, moving: _m, worth: _w, shares: _s, eased: _e, ...c }, impact, group, as, both]) => ({ ...c, how: c.how && { ...c.how, causes: c.how.causes && c.how.causes.map((x) => x.slice(0, 4)) }, impact, group, ...(as != null && { as, both }) })),
  changed: [
    ...(!hasBets ? [] : [{ title: 'Your bets', rows: [...N.columns.filter((c) => !RESERVED[c.id]).sort(byLast).map((c) => [`c.${c.id}`, short(c), c.p.map(r0), chip(c, wayOf(c)), 'bet']), ['', 'Everything not on a bet', N.nobet.p.map(r0), chip(N.nobet, -1), 'off']] }]),
    { title: 'Parts of the product', rows: [...N.areas].sort(byLast).map((a) => [`a.${a.id}`, a.name, a.p.map(r0), chip(a, 0), 'ink']) },
    { title: 'Kinds of work', rows: [...N.kinds].sort(byLast).map((k) => [`k.${k.id}`, k.name, kindOf4(k).slice(1), chip(k, WAY[k.id]), k.id]) },
  ],
  kinds: N.kinds.map((k) => [k.id, k.name, kindOf4(k)[0], kindOf4(k).slice(1), k.lo, k.hi]),
  stages: B.stages || [], stage, healthy: { kinds: B.kinds?.healthy || {}, margin: B.kinds?.margin || 0, waits: B.waits?.limits || {}, merged: B.merged?.limits || {} },
  // Rework's second figure, and the limits its flag is drawn from: healthy up to the first, needing action past the second.
  // With it: every change to recent code, the four things that change was, and the biggest cases of one piece of work replacing another.
  rewritten: N.rewritten && B.kinds?.rewritten?.limits ? { share: r0(N.rewritten.share), exact: [N.rewritten.share, ...N.rewritten.p].map((v) => (v == null ? null : Math.round(v * 10) / 10)), days: N.rewritten.days, limits: B.kinds.rewritten.limits, levels: B.line.plan.redone, p: N.rewritten.p.map((v) => (v == null ? null : r0(v))), to: heading('rework', N.rewritten.p), card: themes.some((t) => t.id === 'rework') ? 'rework' : null,
    note: 'The levels are [LinearB\u2019s 2026 benchmarks](https://linearb.io/resources/engineering-benchmarks). LinearB also counts clean-up and some of the work that builds on recent code. This leaves both out, so its figure is lower than LinearB’s would be. Don’t compare the two directly.', all: r0(N.rewritten.all), parts: N.rewritten.parts,
    // The list leads with the biggest in each part still over the level, since that is what its flag goes by, then the biggest over the window.
    biggest: [...(reworkWhere?.hot || []).map((h) => (N.rewritten.latest || []).find((x) => x.area === h.id)).filter(Boolean), ...(N.rewritten.biggest || [])].filter((x, i, l) => l.findIndex((y) => y.id === x.id) === i).slice(0, 5)
      .map((x) => [x.by, x.own ? '' : x.of, x.lines, x.days, N.areas.find((a) => a.id === x.area)?.name || '', nice(x.on)]) } : null,
  // Each row: its key, name, share over the window and in each period, its share of builder time, how it stands, its changed lines, the share
  // with clean-up and work built on recent code counted too, and whether its last period held enough code to be what the flag goes by.
  reworkWhere: reworkWhere && reworkWhere.areas.length ? Object.fromEntries(['areas', 'bets'].map((set) => [set, reworkWhere[set].map((x) => [x.key, x.name, x.share, x.p, x.time, x.state, x.lines, x.all, x.last >= JUDGED_LINES.period ? 1 : 0])]).concat([['hot', reworkWhere.hot.map((x) => x.name)]])) : null, byProject: Boolean(M.byProject), tickets: M.tickets || 0, kindNotes: B.kinds?.notes || {}, kindNote: ownLevels.length === N.kinds.length ? 'You set these targets.' : [ownLevels.length && `You set the target for ${ownLevels.join(ownLevels.length > 2 ? ', ' : ' and ')}.`, typeof B.kinds?.credit === 'string' ? B.kinds.credit : B.kinds?.credit?.[stage]].filter(Boolean).join(' '), themes, kindCards: Object.fromEntries(N.kinds.map((k) => [k.id, k.id === 'new' ? ['ready', start?.id, 'par'].find((x) => themes.some((t) => t.id === x)) || null : cardFor(k.id)])),
  weeks: fullWeeks.map((w) => w.label),
  kindWeeks: fullWeeks.map((w) => N.kinds.map((k) => w.kinds[k.id])),
  waits: W?.stages.length ? { total: { value: Math.round(W.total.slow), say: hoursCell(W.total.slow), weeks: W.total.weeks.map((w) => w && w.map(pct)) }, rows: W.stages.map((s) => ({ id: s.id, name: s.name, share: r0(s.share), value: Math.round(s.slow), say: hoursCell(s.slow, 'working '), weeks: s.weeks.map((h) => (h === null ? null : pct(h))),
      card: cardFor(`wait.${s.id}`), p: s.p.map((h) => hoursCell(h, 'working ')),
      tip: s.id === 'review' && W.unasked >= 10 ? `${r0(W.unasked)}% of this was before anyone was asked for a review.` : '' })),
    note: '' } : null,
  merged: B.merged ? { exceptional: B.merged.exceptional || null, best: B.merged.best || null, peer: B.peer ? [B.peer.name, B.peer.perBuilderWeek] : null, card: cardFor('room') ?? cardFor('pile'), link: ADVICE.room.short[1] } : null,
  shipped: { who: G.prs || G.withPerson ? weekly('who') : null, peer: B.peer?.name || null, limit: B.size?.limit || null, sizeCard: cardFor('size'), note: [B.size?.credit, B.peer?.credit].filter(Boolean).join(' '),
    rows: [measure('builders', 'builders', sh.overall.builders, show('builders', sh.overall.builders), weekly('builders')),
      measure('prs', 'prs', sh.overall.prs, show('prs', sh.overall.prs), weekly('prs')),
      measure('merged', 'perBuilderWeek', pct(sh.overall.perBuilderWeek), show('perBuilderWeek', sh.overall.perBuilderWeek), weekly('perBuilder')),
      measure('size', 'medianLines', sh.overall.medianLines, String(sh.overall.medianLines), weekly('medianLines'))],
    ...(!MAIN.merges && { periodHead: ['', 'Pull requests', 'Merged a week', 'Median lines'] }),
    periods: [...sh.periods.map((p, i) => shipRow(p.label, p, P.periods[i].start, P.periods[i].end)), shipRow(`All ${M.days} days`, sh.overall, M.start, M.end)] },
  cols: N.columns.map((c) => [c.id, short(c), r0(c.share), group(c.id)]), areas: N.areas.map((a) => [a.id, a.name, r0(a.share)]), grid: Object.fromEntries(N.areas.map((a) => [a.id, N.cols.map((c) => (N.grid[a.id][c] < 0.5 ? 0 : r0(N.grid[a.id][c])))])),
  main: MAIN, look, method: method.map((m) => m.map(curly)),
};
report.changes = changes(report);

// ---- The pull requests behind it.
const behind = new Set(cards.flatMap((c) => c.keys));
let rows = N.rows;
if (o.short) rows = [...N.rows].sort((a, b) => b[5] - a[5]).filter((r, i) => behind.has(r[0]) || i < 150);
const pieces = {};
for (const a of A.areas) for (const p of a.pieces || []) pieces[`${a.id}.${p.id}`] = p.name;
const check = {
  repos: M.repos.map((r) => (oneOwner ? r.split('/')[1] : r)), dates: report.dates, url: M.madeUp ? null : M.repos.map((r) => `https://github.com/${r}/pull/`), notes: [`A pull request, or PR, is one change to the code, big or small, added to the product once it is done.`, ...method.map(([t, x]) => curly(`${t}: ${x}`)), ...(rows.length < N.rows.length ? [`This page lists the pull requests behind the cards and the ${150} that took the most time, ${rows.length} of ${N.rows.length}.`] : [])],
  areas: Object.fromEntries(N.areas.map((a) => [a.id, a.name])), cols: hasBets ? Object.fromEntries(N.columns.map((c) => [c.id, c.name])) : null, kinds: Object.fromEntries(N.kinds.map((k) => [k.id, k.name])), says: N.kinds.map((k) => [k.name, curly(k.says)]), pieces, cards: cards.map((c) => [c.title, c.keys]), total: N.rows.length,
  rows: rows.map((r) => [r[0], team.hide(P.prs[r[0]].title).replace(/[\t\n]/g, ' '), P.prs[r[0]].merged, r[1], r[2], r[3], r[4], r[5], r[7], r[8], r[12] || ''].join('\t')).join('\n'),
  ...(N.rows.some((r) => r[12]) && { halves: { use: 'Customers can use it', base: 'Customers don’t see it' } }),
};

// The pages use the reader's own fonts. A templates/fonts.css goes inside each page, after its styles, so it can embed
// a typeface and set --title and --font without the page fetching anything.
const fontFile = new URL('../templates/fonts.css', import.meta.url);
const fonts = existsSync(fontFile) ? readFileSync(fontFile, 'utf8').trim() : '';
const put = (template, data, out) => {
  const html = readFileSync(new URL(`../templates/${template}`, import.meta.url), 'utf8').replace('/*FONTS*/', fonts);
  const [a, b] = [html.indexOf('/*DATA*/'), html.indexOf('/*END*/')];
  writeFileSync(join(dir, out), `${html.slice(0, a)}/*DATA*/\nconst DATA=${JSON.stringify(data).replace(/</g, '\\u003c')};\n${html.slice(b)}`);
  return readFileSync(join(dir, out)).length;
};
const kb = (n) => `${Math.round(n / 1024)} KB`;
const [x, y] = [put('report.html', report, 'report.html'), put('pull-requests.html', check, 'pull-requests.html')];
if (!value) console.log(`UNANSWERED: the report gives no figure for how much more the team could ship. ${noValue}${MAIN.merges ? '' : ' With this few regular builders, how much each one merges is left out too.'} Tell the founder this reason.`);
console.log(`OK: story.json passed its checks. Wrote ${join(dir, 'report.html')} (${kb(x)}) and ${join(dir, 'pull-requests.html')} (${kb(y)}, ${rows.length} pull requests). Its headline: ${line[0].say.join(' ')}`);
