// What each action could add to the headline, in the headline's own unit. page.mjs orders and labels the actions by it.
import { gainsOf } from './value.mjs';

/** A label goes by the middle of the range, as a share of all the headline could add. The two lines are this report's own. */
export const HIGH = 0.25, MEDIUM = 0.1;
/** Everything that could hold back how much each builder gets merged. The headline measures that gap and nothing splits it between them, so one action carries it. */
const PACE = ['plan', 'stock', 'review', 'build', 'par'], TIES = ['plan', 'stock', 'review', 'test', 'build', 'par'], WORST = ['bad', 'near'];
const FREES = ['upkeep', 'invest', 'rework'];

/** The gain a card could carry. `x` and `y` are points of builder time, moved to a bet short of its split or to new work. */
function lever(c) {
  if (c.about && c.type !== 'outside' && c.type !== 'loose') return { on: 'bet', x: c.size };
  if (c.type === 'ideal') return c.short ? { on: 'bet', x: c.size } : null;
  if (['outside', 'loose'].includes(c.type)) return { on: 'away', x: c.size };
  if (c.type === 'repeat') return { on: 'repeat', y: c.size };
  if (c.kind === 'test') return { on: 'firm', firm: 1 };
  if (['more', 'room', 'pile', 'size'].includes(c.type) || PACE.includes(c.kind)) return { on: 'pace', pace: 1 };
  if (c.type === 'rework') return { on: 'rework', y: c.size };
  if (FREES.includes(c.key)) return { on: 'time', y: c.size };
  return null;
}
/**
 * cards: { key, kind, type, about, size, short, eased, unread } for each action, in the order the page wrote them. `size` is points of builder time where the action is about time.
 *   short: its bet got less than its split. unread: it is about plans nobody could find, so it can't be said to hold anything back.
 * v: what valueOf was given. scored: each stage's score. parWaits: more at once has to wait for something else first.
 * One entry for each card: { alone, last, lo, hi, share, band } when it carries a gain, { as } with the place of the card whose gain it shares, or {} when nothing ties it to the headline.
 * Null when there is no headline, or nothing left for it to add.
 */
export function impactOf(cards, v, { scored = {}, parWaits = false } = {}) {
  const G = gainsOf(v);
  if (!G || G.gain < 0.05) return null;
  const out = cards.map(() => ({})), l = cards.map((c) => (c.habit || c.unread ? null : lever(c)));
  const give = (i, move) => { const [alone, last] = G.range(move), lo = Math.min(alone, last), hi = Math.max(alone, last); if (hi < 0.05) return false; const share = (lo + hi) / 2 / G.gain; out[i] = { alone, last, lo, hi, share, band: share >= HIGH ? 0 : share >= MEDIUM ? 1 : 2 }; return true; };
  const all = (on) => l.map((x, i) => (x?.on === on ? i : -1)).filter((i) => i >= 0), biggest = (list) => [...list].sort((a, b) => (out[b].share || 0) - (out[a].share || 0) || a - b)[0];
  // Merged per builder: the action on the gap itself, or else the lowest score, and of equals plan quality first.
  const pace = all('pace'), rank = (i) => WORST.indexOf(scored[cards[i].kind]?.k), low = (i) => rank(i) >= 0 && !cards[i].eased;
  const can = pace.filter((i) => ['more', 'room'].includes(cards[i].type) || (low(i) && !(cards[i].kind === 'par' && parWaits) && !(cards[i].kind === 'stock' && scored.stock.k !== 'bad')));
  const lead = [...(can.length ? can : pace.filter(low).length ? pace.filter(low) : pace)].sort((a, b) => (cards[b].type === 'more') - (cards[a].type === 'more') || (rank(a) + 3) % 3 - (rank(b) + 3) % 3 || TIES.indexOf(cards[a].kind) - TIES.indexOf(cards[b].kind) || a - b)[0];
  if (lead != null && give(lead, { pace: 1 })) for (const i of pace) if (i !== lead) out[i] = { as: lead };
  const [firm, ...also] = all('firm');
  if (firm != null && give(firm, { firm: 1 })) for (const i of also) out[i] = { as: firm };
  // Time moved to a bet has to come from somewhere, so work outside the strategy is the same gain as the bet it would go to.
  const bets = all('bet').filter((i) => give(i, { x: l[i].x })), bet = biggest(bets);
  for (const i of all('away')) { if (bet != null) out[i] = { as: bet }; else give(i, { x: l[i].x }); }
  // Fixes to one part are inside the time all fixes and upkeep take, and rework in one part is inside the team's.
  const time = all('time').filter((i) => give(i, { y: l[i].y })), up = biggest(time);
  for (const i of all('repeat')) { if (up != null) out[i] = { as: up }; else give(i, { y: l[i].y }); }
  const whole = all('rework').find((i) => cards[i].whole);
  for (const i of all('rework').sort((a, b) => (b === whole) - (a === whole))) { if (whole != null && i !== whole && out[whole].hi) out[i] = { as: whole }; else give(i, { y: l[i].y }); }
  return out;
}
/** A figure as fine as the headline's own, and never more than it adds in all. `now` is where the headline starts. */
const print = (x, now, all) => Math.min(all, now < 10 ? Math.round(x * 10) / 10 : Math.round(x));
/** The range as a card prints it. */
export function saysMore({ lo, hi }, now, all) {
  const [a, b] = [print(lo, now, all), print(hi, now, all)], least = now < 10 ? 0.1 : 1;
  return !a ? `up to +${Math.max(least, b)}` : a === b ? `+${a}` : `+${a} to ${b}`;
}
/** The range in full, for the opened card. `all` is what the headline could add in all, and `from` what it counts. */
export function saysRange(w, now, all, from) {
  const [a, b] = [print(w.alone, now, all), print(w.last, now, all)], some = (x) => x || 'almost none';
  return `Could add ${saysMore(w, now, all).replace('+', '')} of the ${all} more pull requests a week this team could ship, all ${from}.${a === b ? '' : ` It\u2019s ${some(a)} if this is all you change, and ${some(b)} if you do everything else too.`}`;
}
