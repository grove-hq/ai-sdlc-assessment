// Finish before you start: when more work at once has to wait for work already under way. page.mjs asks it which card to write, where that card goes and what may be the place to start.

/** A wait this many times as long in the last period as in the first is getting longer, and with as much merging it means a longer queue. */
const LONGER = 1.25;
/**
 * How reviews stand, for deciding what goes first: 'backed' up, a little 'slow', or 'fine'.
 * k: the score for Review speed. eased: it is back on target in the last period, at half the wait or less. p: the wait in each period, first to last. pile: more pull requests are open and no more of them merge.
 * No score is 'fine', because nothing was seen that more work would add to.
 */
export const reviewsAre = ({ k, eased, p = [], pile }) => (!['bad', 'near'].includes(k) || eased ? 'fine' : k === 'bad' || pile || (p[0] > 0 && p[2] >= LONGER * p[0]) ? 'backed' : 'slow');
/** The stage more work at once waits for: reviews over their target, then work that comes back too often. Fixes hold it only when they are Poor, because they grow in step with the work and a queue grows faster. */
export const holdsMore = (reviews, test) => (reviews !== 'fine' ? 'review' : test === 'bad' ? 'test' : '');
/** The stages of delivery, the closest to merged first. Of two actions as big as each other, the earlier one here goes first. */
export const FINISH = ['review', 'test', 'build', 'par'];
/** themes with the delivery stages after `lead` put in that order, the lowest score first, and more at once last while something holds it. Everything else keeps its place. */
export function finishFirst(themes, { lead, rank, holds }) {
  const out = [...themes], l = FINISH.filter((t) => t !== lead && out.includes(t)), spots = l.map((t) => out.indexOf(t)).sort((a, b) => a - b);
  [...l].sort((a, b) => rank(a) - rank(b)).forEach((t, i) => { out[spots[i]] = t; });
  if (holds && lead !== 'par' && out.includes('par')) out.push(...out.splice(out.indexOf('par'), 1));
  return out;
}
