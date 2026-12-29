// Which of an action's possible causes this team's own data points to, and which it rules out. numbers.mjs and page.mjs call it.
// A cause is marked only when its rule below holds, with enough pull requests behind it. Where no rule holds, nothing is marked:
// the data cannot say, and a guess would read as a finding. Nothing here proves a cause. It says where to look first.
//
// What comes back, by what a card is about (a finding's id, or `short.BET` for a bet that got too little time):
//   { 'repeat.CHAT.TABS': { fresh: { n: 13, fixes: 21, lookback: 21 }, new: false } }
// An object holds the figures for the sentence in advice.json's "tests". `false` means the data rules that cause out.
// A cause that is missing was not tested, or its test said nothing either way.

import { AGENT_OWNED } from './lib.mjs';

/** Fewer than this, and a share of them says nothing steady. */
export const ENOUGH = { prs: 40, fixes: 5, shared: 8, falling: 6, open: 6, reviewed: 20, pieces: 8 };
/** The share that counts as "most", and how far above the team's own usual level a part has to be to stand out. */
const MOST = 0.6, STANDS_OUT = 1.5;
/** Causes that are only worth showing when the data points to them: each one says there may be less to fix than it looks. */
export const ONLY_WHEN_SEEN = new Set(['settling', 'falling', 'stopped', 'catching', 'moving', 'gate', 'serial', 'byhand', 'reviews', 'fresh', 'first']);
/** Causes that mean the problem is already going away, so the card should ask for less. */
export const EASING = new Set(['settling', 'falling', 'stopped', 'catching', 'moving']);

const r0 = (v) => Math.round(v);
const sum = (list, f = (x) => x.days) => list.reduce((s, x) => s + f(x), 0);

/**
 * N: what numbers.mjs writes. prs: prepared.json's pull requests, for each one's period, owner and merge date.
 * ideal: the founder's split, as lib.mjs reads it. waitLimits: the healthy waits for this company's stage. gates: ids of must-do bets.
 */
export function evidence(N, prs, { ideal = null, waitLimits = null, against = null } = {}) {
  const M = N.meta, span = M.span, out = {};
  const put = (key, test, figures) => { (out[key] ??= {})[test] = figures; };
  // Too few pull requests to say anything about why.
  if (M.prs < ENOUGH.prs) return out;
  const rows = N.rows.map(([key, area, piece, col, kind, days, fix]) => ({ key, area, piece, col, kind, days, fix, period: prs[key]?.period, owner: prs[key]?.owner, merged: prs[key]?.merged }));
  const fixes = rows.filter((r) => r.fix), teamFresh = fixes.length ? fixes.filter((r) => r.kind === 'rework').length / fixes.length : 0;
  const byPeriod = (list) => [0, 1, 2].map((p) => list.filter((r) => r.period === p).length);
  const eased = ([a, b, c], n) => n >= ENOUGH.falling && c * 3 <= Math.max(a, b);

  // ---- A part of the product that keeps being fixed.
  const parts = [...new Set(fixes.map((r) => `${r.area}.${r.piece}`))].map((id) => {
    const [area, piece] = id.split('.'), mine = rows.filter((r) => r.area === area && r.piece === piece), fx = mine.filter((r) => r.fix);
    const by = Object.values(fx.filter((r) => r.owner !== AGENT_OWNED).reduce((n, r) => ({ ...n, [r.owner]: (n[r.owner] || 0) + 1 }), {}));
    return { id, mine, fx, people: by.length, top: Math.max(0, ...by), shared: by.length >= 3 && Math.max(0, ...by) * 2 <= fx.length };
  }).filter((p) => p.fx.length >= ENOUGH.fixes);
  // Fixes from several people mean little on a team where that is true of most parts, or with too few parts to compare.
  const sharedIsUsual = parts.length < 3 || parts.filter((p) => p.shared).length * 3 >= parts.length;
  for (const p of parts) {
    const key = `repeat.${p.id}`, F = p.fx.length, fresh = p.fx.filter((r) => r.kind === 'rework').length;
    // Building is new work or platform work there: either means somebody is taking it forward.
    const building = p.mine.filter((r) => !r.fix && (r.kind === 'new' || r.kind === 'invest')).length;
    if (M.rework && fresh >= MOST * F && fresh / F >= STANDS_OUT * teamFresh) put(key, 'fresh', { n: fresh, fixes: F, lookback: M.lookback });
    const late = byPeriod(p.fx), settling = eased(late, F);
    if (settling) put(key, 'settling', { last: late[2], fixes: F, span, as: late[2] ? 'some' : 'none' });
    // Nothing being built there points to no plan only while the fixes keep coming.
    put(key, 'new', building * 4 > F ? false : settling ? undefined : { new: building, prs: p.mine.length, as: building ? 'some' : 'none' });
    put(key, 'owner', !p.shared ? false : sharedIsUsual || F < ENOUGH.shared ? undefined : { fixes: F, people: p.people });
  }

  // ---- Rework, for the team and for each part with a lot of it.
  const rework = N.kinds.find((k) => k.id === 'rework');
  // The card leads with the share of code that rewrote recent code, so whether rework is coming down goes by that figure where the run has it.
  const code = N.rewritten?.p?.every((v) => v != null) ? N.rewritten.p : null, falling = code || (rework && rework.confidence !== 'noise' ? rework.p : null);
  if (falling && falling[0] >= 4 && falling[2] * 2 <= falling[0]) put('rework', 'falling', { from: r0(falling[0]), to: r0(falling[2]), span, ...(code ? { as: 'code' } : {}) });
  for (const f of N.findings.filter((x) => x.type === 'rework' && x.on === 'area')) {
    const [, area, piece] = f.id.split('.'), late = byPeriod(rows.filter((r) => r.kind === 'rework' && r.area === area && r.piece === piece)), n = sum(late, (x) => x);
    if (eased(late, n)) put(f.id, 'falling', { last: late[2], n, span, as: 'count' });
  }

  // ---- Keeping the lights on.
  const [fixing, routine] = ['fixes', 'routine'].map((id) => N.lightsParts?.find((x) => x.id === id)?.share || 0);
  if (fixing + routine >= 5 && routine >= MOST * (fixing + routine)) put('lights', 'routine', { share: r0((100 * routine) / (fixing + routine)) });
  if (M.rework && fixes.length >= 2 * ENOUGH.fixes && teamFresh >= MOST) put('lights', 'fresh', { n: fixes.filter((r) => r.kind === 'rework').length, fixes: fixes.length, lookback: M.lookback, as: 'team' });

  // ---- Waiting for a first review.
  const W = N.waiting;
  if (W?.stages?.length) {
    put('wait.review', 'unasked', W.unasked >= 20 ? { share: r0(W.unasked) } : undefined);
    if (W.big && W.big.n >= ENOUGH.reviewed) put('wait.review', 'big', W.big.slow >= 2 * W.big.rest && W.big.slow >= 200 ? { slow: W.big.slow, rest: W.big.rest } : W.big.slow <= W.big.rest ? false : undefined);
  }

  // ---- Open pull requests piling up.
  if (W?.open?.now?.n >= ENOUGH.open) { const { n, old, half } = W.open.now;
    if (old * 3 >= n) put('pile', 'stale', { old, n });
    else if (old * 10 <= n && half <= 3) put('pile', 'moving', { n, days: Math.max(1, half) }); }

  // ---- Room to merge more per builder.
  // Few open at once is only a sign of it when most days have one or two going as well.
  const DAY = N.line?.all?.behind;
  if (W?.open?.p?.[2] > 0 && W.open.p[2] < 2 && !(DAY?.par?.spread?.[0] < 60)) put('room', 'serial', { open: Math.round(W.open.p[2] * 10) / 10, span });
  const slowest = waitLimits && (W?.stages || []).filter((s) => waitLimits[s.id] && Math.round(s.slow) > waitLimits[s.id][1]).sort((a, b) => b.slow - a.slow)[0];
  if (slowest) put('room', 'reviews', { hours: r0(slowest.slow), what: { review: 'for a first review', approve: 'in review before approval', merge: 'between approval and merge' }[slowest.id] });
  // Review that got at least a quarter slower while builders took on less.
  { const w = (W?.stages || []).find((x) => x.id === 'review'), [a, , b] = w?.p || []; if (a > 0 && b >= 1.25 * a && Math.min(w.n?.[0] ?? 0, w.n?.[2] ?? 0) >= ENOUGH.reviewed) put('more', 'slowed', { from: Math.round(a * 10) / 10, to: Math.round(b * 10) / 10, span }); }
  // An agent that leaves no trace in the commits is not seen, so this needs some trace to count from.
  const traced = (N.agents?.withPersonShare || 0) + (N.agents?.prShare || 0);
  if (traced >= 5 && traced < 33) put('room', 'byhand', { share: r0(traced) });

  { const none = DAY?.review?.found?.[2]; if (none >= 40) put('wait.review', 'skipped', { share: r0(none) }); }
  // ---- Slow builds: is it the big ones? And what took the time that did not go on new work?
  if (DAY?.build?.sizes && DAY.build.size) { const t = DAY.build.size, over = Math.max(...[t[2], t[3]].filter((v) => v != null), 0), rest = Math.max(...[t[0], t[1]].filter((v) => v != null), 0), share = r0(DAY.build.sizes[2] + DAY.build.sizes[3]), says = (h) => `${r0(h)} hours`;
    if (share < 10) put('stage.build', 'bigbuild', false);
    else if (rest >= 1 && over >= 2 * rest) put('stage.build', 'bigbuild', { share, over: says(over), rest: says(rest) }); }
  { const top = DAY?.ready?.kinds?.[0]; if (top && top[1] >= 40) for (const key of ['stage.ready', 'stage.stock']) put(key, 'filled', { name: N.kinds.find((k) => k.id === top[0])?.name || top[0], share: r0(top[1]) }); }
  // Whether plans were ready to start is known only where the tracker keeps the day each one was.
  if (N.line?.all.stock) { const v = N.line.all.stock.weeks; for (const key of ['stage.ready', 'lights', 'invest', 'room', 'more']) put(key, 'ahead', v < 0.5 ? { weeks: v } : false); }

  if (out.lights?.fresh) put('stage.ready', 'fresh', out.lights.fresh);

  // ---- Platform work.
  const invest = rows.filter((r) => r.kind === 'invest'), investDays = sum(invest);
  if (investDays > 0) {
    const gate = N.columns.filter((c) => c.gate).map((c) => [c.name, sum(invest.filter((r) => r.col === c.id))]).sort((a, b) => b[1] - a[1])[0];
    const must = gate && gate[1] * 3 >= investDays;
    if (must) for (const key of ['invest', 'stage.ready']) put(key, 'gate', { share: r0((100 * gate[1]) / investDays), name: gate[0] });
    const by = Object.values(invest.reduce((n, r) => ({ ...n, [`${r.area}.${r.piece}`]: (n[`${r.area}.${r.piece}`] || 0) + r.days }), {})).sort((a, b) => b - a);
    if (by[0] * 3 >= investDays) for (const key of ['invest', 'stage.ready']) put(key, 'onebig', { top: r0((100 * by[0]) / investDays) });
    // Many small pieces with no big one. A must-do, or one large piece, is a decision somebody made, not drift.
    if (by[0] * 100 > 15 * investDays) for (const key of ['invest', 'stage.ready']) put(key, 'spread', false);
    else if (!must && by.length >= ENOUGH.pieces) for (const key of ['invest', 'stage.ready']) put(key, 'spread', { parts: by.length, top: r0((100 * by[0]) / investDays) });
  }

  // ---- Work that no bet covers: has it already stopped?
  const end = Date.parse(`${M.end}T00:00:00Z`), recent = (r) => r.merged && end - Date.parse(`${r.merged}T00:00:00Z`) <= 14 * 864e5;
  const stopped = (key, mine) => { const all = sum(mine), last = sum(mine.filter((r) => r.period === 2));
    if (mine.length >= ENOUGH.fixes && all > 0 && last <= 0.15 * all && sum(mine.filter(recent)) <= 0.03 * all) put(key, 'stopped', { last: r0((100 * last) / all), span }); };
  for (const f of N.findings.filter((x) => x.type === 'outside' && x.on === 'area')) { const [, area, piece] = f.id.split('.'); stopped(f.id, rows.filter((r) => r.area === area && r.piece === piece && r.col === 'OUTSIDE')); }
  for (const a of N.areas) stopped(`loose.${a.id}`, rows.filter((r) => r.area === a.id && r.col === 'NONE'));

  // ---- A bet that got too little time: is it already catching up, and did something else take the time?
  const bets = N.columns.filter((c) => N.bets.some((b) => b.id === c.id));
  for (const c of bets) {
    const key = `short.${c.id}`, want = ideal?.bets?.[c.id] ?? null;
    if (c.p[2] - c.p[0] >= 5 && c.p[2] >= 1.5 * c.p[0] && c.confidence !== 'noise') put(key, 'catching', { from: r0(c.p[0]), to: r0(c.p[2]), span });
    if (want === null || !against || against(c, want) !== 'low') continue;
    const gap = want - r0(c.share);
    const over = [...bets.filter((x) => x.id !== c.id && ideal.bets[x.id] != null).map((x) => [x.name, r0(x.share) - ideal.bets[x.id]]), ...(ideal.none != null && N.nobet ? [['Work on no bet', r0(N.nobet.share) - ideal.none]] : [])].sort((a, b) => b[1] - a[1])[0];
    if (over && over[1] >= Math.max(5, gap / 2)) put(key, 'first', { name: over[0], points: over[1] });
  }
  // JSON keeps no `undefined`, so nothing is left behind for a test that said nothing.
  return JSON.parse(JSON.stringify(out));
}

/** What a card is about, as the key `evidence` files it under: by the kind of advice it gets, then the finding. */
export const subjectOf = (f, topic, about) => (!f ? null : topic === 'short' ? `short.${about || f.subject}` : topic === 'upkeep' ? 'lights' : topic === 'agents' ? 'room' : ['room', 'invest', 'pile', 'more'].includes(topic) ? topic : topic === 'rework' && f.on === 'kind' ? 'rework' : f.type === 'loose' ? `loose.${about || ''}` : f.id);

/** One sentence of this team's figures for a cause the data points to, from advice.json's "tests". */
export const sentence = (tests, test, figures) => { const t = tests[test]?.[figures.as || 'some'] || tests[test]?.some || ''; return t.replace(/\{(\w+)\}/g, (_, k) => figures[k]); };

/**
 * A card's causes in the order the page shows them, up to `most` and then any that says nothing is wrong: the ones the data points to first, marked, then the rest as possibilities.
 * A cause the data rules out is left off, and so is one that is only worth showing when the data points to it.
 * Each comes back as [name, what you would see or what the report shows, picture, mark, what to do if it is the cause, test, what to look up].
 * The mark is 3 for one that says the problem is already easing, 2 for a cause the data points to, and 0 for a possibility.
 */
export function ranked(causes, seen, tests, most = 3) {
  const all = (causes || []).map(([name, sign, pic, test, then, check]) => {
    const figures = test ? seen?.[test] : undefined;
    if (figures === false || (figures === undefined && ONLY_WHEN_SEEN.has(test))) return null;
    return figures ? [name, sentence(tests, test, figures), pic, EASING.has(test) ? 3 : 2, then || '', test, check || ''] : [name, sign, pic, 0, then || '', test || '', check || ''];
  }).filter(Boolean);
  const own = all.filter((x) => x[5] === 'means'), rest = all.filter((x) => x[5] !== 'means');
  return [...[3, 2, 0].flatMap((mark) => rest.filter((x) => x[3] === mark)).slice(0, most), ...own];
}
