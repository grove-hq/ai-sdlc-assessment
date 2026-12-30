// The top of the report: how much of what a team merges is new work on its bets now, how much the same team could, and where the difference comes from.
// Team totals only. page.mjs draws it, and docs/method.md says it in words.

/** A one-place figure without a trailing .0. */
const one = (v) => String(Math.round(v * 10) / 10);
// Figures under 10 keep a decimal, or rounding would pull them away from the multiple printed beside them.
const less = (a, b) => Math.round((a - b) * 10) / 10;
const up = (x) => Math.max(1, x);
/** Whether new work starts from clear plans, from the plan score. Null when nothing scored it, or when most plans couldn't be found, because then nobody knows. */
export const clearPlans = (k, lost) => (lost || k === 'none' ? null : k === 'great');

/** The bet furthest short of the time it was meant to get, in the two figures the rest of the page shows. With `brief`, the one line that leaves room for another. */
const saysShort = (bets, brief) => {
  const short = bets.filter((b) => b.want - b.share >= 1).sort((a, b) => b.want - b.share - (a.want - a.share)), b = short[0];
  if (brief) return b ? `${b.name ? `\u201c${b.name}\u201d` : 'One bet'} got ${Math.round(b.share)}% of time, not ${Math.round(b.want)}%.` : '';
  return b ? `${b.name ? `\u201c${b.name}\u201d` : 'One bet'} got ${Math.round(b.share)}% of time. You planned ${Math.round(b.want)}%.` : 'Follow the split you planned more closely.';
};
/** Time by bet, new work, merged per builder and new work that holds up: the headline's four measures, and what each could multiply. Null when none of the time went on the bets. */
function stepsOf({ bets, weeks, fresh, freshGoal, back, judged, rate, shown, plain = 0, rules }) {
  const { step, speed, pace, hold, judge } = rules, cap = (x, most = step) => Math.min(most, up(x));
  const open = !bets.length ? 'bets' : bets.some((b) => b.want == null) ? 'split' : null;
  if (open) bets = open === 'bets' ? [{ share: 100, want: 100, fresh: plain }] : bets.map((b) => ({ ...b, want: b.share }));
  const sum = (l, f) => l.reduce((t, b) => t + f(b), 0), goal = sum(bets, (b) => b.want), fits = sum(bets, (b) => Math.min(b.share, b.want));
  if (!fits) return null;
  const read = judged >= judge && back != null, held = read ? 100 - back : 100;
  // A bet that got more time than planned counts only up to its plan, so more of one bet can't stand in for another.
  const week = (f) => (sum(bets, (b) => f(b) * (b.share > 0 ? Math.min(1, b.want / b.share) : 1)) / weeks) * (held / 100);
  const mine = week((b) => b.fresh - (b.alone || 0)), agents = week((b) => b.alone || 0);
  // With too few builders to show what each one merges, the gain must not give it away, so pace is left out.
  const more = shown && rate ? cap(pace / rate, speed) : 1, firm = up(hold / held);
  // x: points of time moved to the bets short of their split. y: points moved to new work. p, f: whether each builder merges more, and whether new work holds up.
  const could = (x, y, p, f) => mine * cap((fits + x) / fits) * cap(fresh > 0 ? (fresh + y) / fresh : 1) * cap((p ? more : 1) * (f ? firm : 1), speed) + agents;
  return { bets, open, read, held, mine, now: mine + agents, more, firm, could, x: Math.max(0, goal - fits), y: Math.max(0, freshGoal - fresh) };
}
/**
 * What one change adds to the headline: { gain, range }. `range` takes { x, y, pace, firm } and gives [alone, last], both a week: the only change from today, and the last change once everything else is on target.
 * The steps multiply, so ranges don't add up to the gain. Null when there is no headline.
 */
export function gainsOf(args) {
  if (!valueOf({ ...args, note: () => {} })?.parts.length) return null;
  const s = stepsOf(args), top = s.could(s.x, s.y, 1, 1);
  return { now: s.now, gain: top - s.now, range: ({ x = 0, y = 0, pace = 0, firm = 0 }) => {
    const alone = s.could(Math.min(s.x, x), Math.min(s.y, y), pace, firm) - s.now, last = top - s.could(Math.max(0, s.x - x), Math.max(0, s.y - y), pace ? 0 : 1, firm ? 0 : 1);
    return [alone, last]; } };
}
/**
 * bets: [{ share, want, fresh }] for every bet: its share of builder time, the share it was meant to get, and how many pull requests of new work it merged.
 * name: what the bet is called. Work that has to be done, such as a security audit, is a bet like any other once the founder names it.
 * alone: how many of `fresh` agents wrote with no person committing. They took none of anyone's time, so they count now and no step multiplies them.
 * merged: everything the team merged, and `apart` how much of that agents wrote with no person committing. weeks: how long the window is. fresh: new work's share of builder time, and freshGoal the least it should be.
 * back: the share of new work that needed a fix, out of `judged`. rate: merged per builder a week without what agents wrote alone, and `shown` whether the page may show it.
 * clear: what clearPlans says. slow: reviews are over their target, so more can't merge until they speed up. rules: `value` in benchmarks.json.
 * sized: a later report's pull requests are counted at the size they had in the first one, because they are smaller now. Every count here is already that, and the line has to say so.
 * plain: how many pull requests of new work merged in all. It is what counts when there are no bets, because nobody has said then what is worth more.
 * With no bets, or a bet with no share expected of it, the split adds nothing and `open` says what is missing. New work can still add to Strategy.
 * Null when too little merged to say anything about. `note` is then told why, for the agent to pass on.
 */
export function valueOf(args) {
  const { merged, apart = 0, weeks, fresh, shown, rate, clear, slow = false, rules, sized = false, note = () => {} } = args, { speed, hold, least, steady } = rules;
  if (!(weeks > 0)) return null;
  const s = stepsOf(args);
  if (!s) return note('None of the time went on the bets, so there is nothing to work it out from.'), null;
  const { bets, open, read, held, mine, now, more, firm, could } = s, planning = fresh > 0 ? Math.min(rules.step, (fresh + s.y) / fresh) : 1;
  if (now < least || mine <= 0) { const w = one(now); return note(`Only about ${w} pull request${w === '1' ? ' a week was' : 's a week were'} new work${open === 'bets' ? '' : ' on the bets'}, and it takes ${least} a week to give one.`), null; }
  const faster = Math.min(speed, more * firm) / firm, print = (v) => (now < 9.95 ? Math.round(v * 10) / 10 : Math.round(v));
  const at = [now, could(s.x, 0, 0, 0), could(s.x, s.y, 0, 0), could(s.x, s.y, 1, 1)], n = at.map(print), times = at[3] / now, all = Math.round(merged / weeks), what = open === 'bets' ? 'new work' : 'value', counted = `${sized ? 'At your first report\u2019s size, you' : 'You'} merge ${all} pull requests a week, and ${n[0]} ${n[0] === 1 ? 'is' : 'are'} new work ${open === 'bets' ? 'that holds up' : 'on your bets'}`;
  // Only what each builder merges changes the total. Time moved to the bets, or to new work, changes what the same number of pull requests is about.
  const total = Math.max(n[3], Math.round(((merged - apart) * faster + apart) / weeks));
  // Nothing left to gain is only worth saying when every step could be seen. Otherwise there is nothing to say.
  if ((times < steady || n[3] === n[0]) && (open || !shown || !rate || !read)) return note('What it could measure left too little to gain, and it could not measure everything.'), null;
  if (times < steady || n[3] === n[0]) return { now: n[0], to: n[0], all, open, parts: [], say: [`You already ship all the ${what} this report can see in your team.`, `${counted}.`] };
  const plans = clear === false && more > 1.02;
  const how = plans ? `Write clearer plans${slow ? ' and speed up reviews' : ''}, so more can run at once.` : slow ? 'Speed up reviews, so each builder can run more at once.' : 'Have each builder run more at once.';
  // Both say what the time should go on: the bets, and new work over everything else. They are one box.
  const short = n[1] > n[0], low = n[2] > n[1], toNew = `New work got ${Math.round(fresh)}% of time. Aim for ${Math.round(fresh * planning)}%.`;
  const parts = [
    [open === 'bets' ? 'Builder time' : 'Strategy', less(n[2], n[0]), short && low ? [saysShort(bets, true), toNew].filter(Boolean).join(' ') : low ? toNew : saysShort(bets)],
    [plans ? 'Planning and delivery' : 'Delivery', less(n[3], n[2]), more <= 1.02 && firm > 1 ? `Catch more before it merges. ${Math.round(held)}% of new work needs no fix. Aim for ${hold}%.`
      : `${how} Each builder could merge ${Math.round(100 * (faster - 1))}% more.`],
  ].filter(([, v]) => v > 0);
  return { now: n[0], to: n[3], all, ...(sized && { sized }), total, open, parts, more: faster, say: [`You could ship up to ${one(n[3] / n[0])}\u00d7 the ${what} with the team you have.`, `${counted}. It could be ${n[3]} of ${total > all ? total : `the same ${all}`}.`] };
}
