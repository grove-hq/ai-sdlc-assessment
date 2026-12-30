// How much code a pull request holds, so a team can't look better by only splitting its work into more of them.
// The first report's average is the unit. Every later report counts pull requests at that size too, and goes by the lower of the two counts.
import { diffDays, isGenerated } from './lib.mjs';

/** What one file can add in 30 days, in lines. It keeps 77% or more of the code in the three open-source projects we checked, and one huge file can't set the average. */
export const FILE_LINES = 400;
/** Raised whenever lines are counted another way, so a size saved before that is worked out again and never compared. */
export const SIZE_V = 2;
const BLOCK = 30, FILES_READ = 100;
// Translations usually arrive in bulk from a tool, hundreds of files at a time, in every language at once.
const TRANSLATED = /(^|\/)(locales?|i18n|l10n|translations?|lang)\/.*\.(json|ya?ml|po|properties|strings|xlf|xliff|arb|resx)$|\.lproj\//i;
const skipped = (f) => isGenerated(f) || TRANSLATED.test(f);
/** How far apart the two counts have to be before the page says anything about size. */
export const APART = 0.1;

/**
 * Lines each pull request changed, as key -> lines. prs: [{ key, merged, raw, mine }], raw being what fetch.mjs saved, and mine the share of its commits that are its own when some landed elsewhere.
 * A file that only lost lines that month adds none: taking out old code can be 40,000 lines in an afternoon, and one such pull request would set the average for all the others.
 * The cap goes by file and month over the whole team, and not by pull request, so the same changes add up to the same however they are split.
 */
export function linesOf(prs, start, cap = FILE_LINES) {
  const at = (p, f) => `${Math.floor(diffDays(start, p.merged) / BLOCK)}|${p.raw.repo}|${f}`, seen = new Map();
  for (const p of prs) for (const [f, a, r] of p.raw.files) { if (skipped(f)) continue; const k = at(p, f), t = seen.get(k) || [0, 0]; seen.set(k, [t[0] + a, t[1] + r]); }
  const part = (p, [f, a, r]) => { const t = seen.get(at(p, f)); return !t || !t[0] || isGenerated(f, ...t) ? 0 : (a + r) * Math.min(1, cap / (t[0] + t[1] || 1)); };
  return new Map(prs.map((p) => {
    const read = p.raw.files.reduce((s, f) => s + part(p, f), 0), all = p.raw.files.reduce((s, f) => s + f[1] + f[2], 0);
    // fetch.mjs reads every file of a big pull request, unless GitHub refuses or it has over 3,000. The rest are then taken to be like the ones that were, or splitting a huge one would turn up lines nobody had counted.
    const more = p.raw.files.length >= FILES_READ && all ? Math.max(0, p.raw.additions + p.raw.deletions - all) / all : 0;
    return [p.key, read * (1 + more) * (p.mine ?? 1)];
  }));
}

const tally = (rows, lines) => [Math.round(rows.reduce((s, r) => s + (lines.get(r.key) || 0), 0)), rows.length];
/**
 * What this report would hand to the next one: lines and pull requests in all, on new work, on the new work Test quality judges, and on each bet's new work.
 * rows: { key, kind, col }. Totals only, so nothing here is about one person or one pull request.
 */
export const sizeOf = ({ rows, lines, judged = [], bets = [], cfg, cap = FILE_LINES }) => { const fresh = rows.filter((r) => r.kind === 'new');
  return { v: SIZE_V, cap, from: cfg.start, to: cfg.end, repos: cfg.repos, all: tally(rows, lines), new: tally(fresh, lines), test: tally(judged, lines), bets: Object.fromEntries(bets.map((b) => [b.id, [b.name, ...tally(fresh.filter((r) => r.col === b.id), lines)]])) }; };

export const sameRepos = (a, b) => { const l = (x) => [...x].map((r) => r.toLowerCase()).sort().join(','); return l(a) === l(b); };
const FEW = 10;
/** The first report's average size for one kind of count. A bet it didn't have, or had too little of, goes by all its new work. */
export const unitOf = (first, what, bet) => {
  const of = (t) => (t && t[1] >= FEW && t[0] > 0 ? t[0] / t[1] : null), b = bet && first.bets?.[bet.id];
  return (b && b[0] === bet.name && of(b.slice(1))) || (what === 'test' && of(first.test)) || (what !== 'all' && of(first.new)) || (first.all[0] > 0 && first.all[1] > 0 ? first.all[0] / first.all[1] : null);
};
/** The lower of how many there were and how many that would be at the first report's size. */
export const counted = (rows, lines, unit) => (unit ? Math.min(rows.length, rows.reduce((s, r) => s + (lines.get(r.key) || 0), 0) / unit) : rows.length);
