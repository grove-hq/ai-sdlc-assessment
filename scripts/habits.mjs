// The practices around coding agents that the report looks for, each with one measure, the level to reach and what shows it.
// A practice that is missing becomes one action. One that is there, or that could not be read, says nothing.
// They come from how Grove's own team works: https://grovehq.com/blog/software-factory and https://grovehq.com/blog/trellis-open-source
import { firstOf, usualOffset, workHours } from './waits.mjs';

/** Raise it when practices.json changes shape. */
export const PRACTICES = 2;
/** The files that hold a team's checks and the rules they enforce. */
const GUARD = /(^|\/)(\.github\/workflows\/[^/]+\.ya?ml|CODEOWNERS|\.gitlab-ci\.yml|\.circleci\/config\.yml|\.?eslint(rc)?(\.[\w.]+)?|eslint\.config\.\w+|biome\.jsonc?|\.oxlintrc\.json|\.?dependency-cruiser\.\w+|\.stylelintrc[\w.]*|stylelint\.config\.\w+|lefthook\.ya?ml|\.pre-commit-config\.yaml|\.semgrep[\w.]*|ruff\.toml|\.golangci\.ya?ml|\.rubocop\.yml|\.importlinter)$|(^|\/)(\.husky|\.trellis|\.semgrep)\/[^/]+$/;
export const isGuard = (f) => GUARD.test(f) && !/(^|\/)(node_modules|vendor|examples?|fixtures?|templates?)\//.test(f);
/** A line that switches a check off, in the languages most teams use. Left out: @ts-expect-error, which fails the build once it isn't needed, and skipped tests, which often skip only on some machines. */
export const OFF = /eslint-disable|@ts-ignore|@ts-nocheck|biome-ignore|oxlint-disable|stylelint-disable|--no-verify|# noqa|# type: ignore|\/\/ ?nolint|rubocop:disable|nosemgrep|continue-on-error: true/;
/** The kinds of check, the words that give each away, and what to call it. */
export const KINDS = [
  ['tests', /\b(tests?|vitest|jest|pytest|rspec|playwright|cypress|e2e|go test|cargo test|phpunit|mocha)\b/i, 'tests'],
  ['lint', /\b(lint(er|ers|ing)?|eslint|biome|ruff|flake8|rubocop|clippy|golangci|oxlint|credo|phpstan)\b/i, 'a linter'],
  ['types', /\b(type-?check(s|ing)?|type checks?|tsc|mypy|pyright|sorbet|cargo (check|build|test)|go (build|vet|test)|gradlew|mvn|swift build|xcodebuild|dialyzer)\b/i, 'type checks'],
  ['security', /semgrep|codeql|snyk|trivy|gitleaks|trufflehog|secret.?scan|brakeman|\bbandit\b|osv-scanner|pip-audit|dependency-review|\bsast\b|security[ -](scan|audit|check)/i, 'a security scan'],
  ['rules', /dependency-cruiser|depcruise|dependency boundar|import-linter|importlinter|archunit|ast-grep|ast rules|trellis|no-restricted-(imports|syntax|paths)|enforce-module-boundaries|eslint-plugin-boundaries|packwerk|deptrac/i, 'rules on how the code fits together'],
  ['design', /@shadcn\/lint|stylelint|no-raw-colors|no-arbitrary-values?|no-hardcoded-colors?|design-tokens?|token-exceptions|eslint-plugin-tailwindcss|better-tailwindcss/i, 'design rules'],
];
/** Which kinds of check a repository has, from the names of the checks that ran, its config files, and what those files say. */
export const readChecks = (names, files, texts) => {
  // A comment can name a check without running it, and so can a rule that is turned off.
  const all = [...names, ...files, ...texts.flatMap((t) => t.split('\n').filter((l) => !/^\s*(#|\/\/|\*)|:\s*["']off["'],?\s*$/.test(l)))].join('\n'); return KINDS.filter(([, r]) => r.test(all)).map(([id]) => id); };

/** Does a CODEOWNERS file name an owner for this path? The last line that matches decides, as on GitHub. */
export function owns(rules, path) {
  let yes = false;
  for (const line of rules.split('\n')) {
    const [pattern, ...who] = line.replace(/(^|\s)#.*$/, '').trim().split(/\s+/);
    if (!pattern) continue;
    const from = pattern.startsWith('/') || pattern.slice(0, -1).includes('/') ? '^' : '(^|/)', body = pattern.replace(/^\//, '').replace(/\/$/, '');
    const r = body.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?|\*|\?/g, (m) => (m === '?' ? '[^/]' : m === '*' ? '[^/]*' : '.*'));
    // `docs/*` covers the files in that folder and not the ones in folders below it.
    if (new RegExp(`${from}${r}${pattern.endsWith('/') ? '/' : /\/\*$/.test(pattern) ? '$' : '(/|$)'}`).test(path)) yes = who.length > 0;
  }
  return yes;
}

/** Parts of the code where a mistake costs most: who can get in, money, and the shape of the data. */
const RISKY = /(^|[/._-])(auth|authn|authz|oauth|sso|permissions?|rbac|acl|billing|payments?|checkout|migrations?|tenan(t|cy)|middleware|encryption)([/._-]|$)/i, NOT_CODE = /\.(mdx?|txt|snap|svg|png)$|(^|\/)(tests?|__tests__|docs?|fixtures)\/|\.(test|spec|stories)\./i;
const pc = (n, of) => (of ? Math.round((100 * n) / of) : 0), at75 = (l) => { const s = [...l].sort((a, b) => a - b); return s[Math.round(0.75 * (s.length - 1))]; };
/** The words a person or an agent wrote about a change: comments, empty boxes, images and bare links are not a description. */
const said = (body) => String(body || '').replace(/<!--[\s\S]*?-->|!\[[^\]]*\]\([^)]*\)|https?:\/\/\S+|^\s*[-*] \[.\].*$|^#+ .*$/gm, '').replace(/\s+/g, ' ').trim();

/** The level each practice should reach. A practice shows as missing past `flag`, so one just short of the level is left alone. */
export const GOALS = { aireview: { goal: 90, flag: 80 }, aifirst: { goal: 90, flag: 80 }, brief: { goal: 90, flag: 80 }, drafts: { goal: 75, flag: 50 }, copies: { goal: 90, flag: 80 }, risky: { goal: 100, flag: 95 }, owned: { goal: 100, flag: 90 }, switchoff: { goal: 1, flag: 3 }, reapprove: { goal: 4, flag: 4 }, conflicts: { goal: 5, flag: 15 } };
const ENOUGH = 20;

/**
 * What is missing. rows: the report's pull requests, as [key, area]. prs: prepared.json's. raw: key -> what fetch.mjs kept. R: reviews.json's
 * pull requests, or null. X: practices.json, or null. Each one comes back as { id, stage, v, n, of, goal, hit, all, note }: the measure, the pull requests behind it, and those it was counted out of.
 */
export function habits({ rows, prs, raw, R, X, people }) {
  const out = [], keys = rows.map((r) => r[0]), put = (id, stage, x) => out.push({ id, stage, goal: GOALS[id]?.goal ?? null, ...x });
  const latest = (l) => [...l].sort((a, b) => String(prs[b].mergedAt).localeCompare(String(prs[a].mergedAt)));
  const share = (id, stage, all, good, x = {}) => { const ok = all.filter(good), v = pc(ok.length, all.length); if (all.length >= ENOUGH && v < GOALS[id].flag) put(id, stage, { v, n: ok.length, of: all.length, hit: latest(all.filter((k) => !good(k))), all, ...x }); };
  const files = (k) => (raw.get(k)?.files || []).map((f) => f[0]), risky = keys.filter((k) => files(k).some((f) => RISKY.test(f) && !NOT_CODE.test(f))), isRisky = new Set(risky);
  const team = people > 1, seen = R ? keys.filter((k) => R[k]) : [], who = Object.fromEntries(seen.map((k) => [k, firstOf(R[k], prs[k].mergedAt)])), byAi = (k) => who[k].ai != null || !!who[k].clean;

  if (seen.length >= ENOUGH) {
    share('aireview', 'review', seen, byAi);
    const both = seen.filter((k) => who[k].ai != null && who[k].person != null);
    if (team) share('aifirst', 'review', both, (k) => who[k].ai <= who[k].person);
    const approved = (k) => R[k].reviews.some(([s, t]) => s === 'APPROVED' && Date.parse(t) <= Date.parse(prs[k].mergedAt));
    if (team) share('risky', 'review', risky.filter((k) => R[k]), approved);
    share('drafts', 'test', seen, (k) => (R[k].events || []).some(([e]) => e === 'ready'));

    const commits = (k) => (raw.get(k)?.commits || []).map(([, head, by]) => ({ head, t: Date.parse(by?.[0]?.[3]) })).filter((c) => c.t);
    const clock = usualOffset(keys, new Map(keys.map((k) => [k, (raw.get(k)?.commits || []).flatMap((c) => (c[2] || []).map((a) => a[3]))])));
    // From the last commit made after changes were asked for to the approval: the work was done, and it waited to be looked at again.
    const again = seen.flatMap((k) => { const l = R[k].reviews.map(([s, t]) => [s, Date.parse(t)]).sort((a, b) => a[1] - b[1]), asked = l.find(([s]) => s === 'CHANGES_REQUESTED')?.[1], yes = asked && l.find(([s, t]) => s === 'APPROVED' && t > asked)?.[1], done = yes && commits(k).map((c) => c.t).filter((t) => t > asked && t <= yes).sort((a, b) => b - a)[0]; return done ? [[k, workHours(done, yes, clock)]] : []; });
    if (again.length >= ENOUGH) { const v = Math.round(at75(again.map((x) => x[1]))); if (v > GOALS.reapprove.flag) { const by = Object.fromEntries(again); put('reapprove', 'review', { v, n: again.length, of: again.length, hit: again.filter((x) => x[1] > GOALS.reapprove.goal).sort((a, b) => b[1] - a[1]).map((x) => x[0]), all: again.map((x) => x[0]), hours: by }); } }
    // Taking in the main branch once a change is approved. A rebase leaves no trace, so this counts low.
    const yes = seen.filter(approved), late = yes.filter((k) => { const t = Math.min(...R[k].reviews.filter(([s]) => s === 'APPROVED').map(([, x]) => Date.parse(x))); return commits(k).some((c) => c.t > t && /^Merge (remote-tracking )?(branch\b.*\b(main|master|develop)\b|(origin\/)?(main|master|develop)\b)/.test(c.head)); });
    if (yes.length >= ENOUGH && pc(late.length, yes.length) >= GOALS.conflicts.flag) put('conflicts', 'review', { v: pc(late.length, yes.length), n: late.length, of: yes.length, hit: latest(late), all: yes });
  }
  // A few lines explain themselves, so only changes big enough to need it are asked for a description.
  if (team && raw.size) share('brief', 'review', keys.filter((k) => prs[k].lines > 50 && raw.get(k)), (k) => said(raw.get(k).body).length >= 140);

  if (X?.v === PRACTICES) {
    const read = X.repos.filter((x) => x.read && x.checks && !x.unread), all = X.repos.length === read.length && read.length > 0;
    // A repository with no screens, such as a library, may have nothing to run a copy of.
    const sampled = keys.filter((k) => X.sample[k] && X.repos[prs[k].repo]?.ui);
    share('copies', 'test', sampled, (k) => X.sample[k].copy === 1);
    if (all) {
      const basic = KINDS.slice(0, 4).filter(([id]) => id !== 'types' || read.some((x) => x.typed)), ok = (x, id) => x.checks.includes(id) || (id === 'types' && !x.typed), missing = basic.filter(([id]) => !read.every((x) => ok(x, id)));
      if (missing.length) put('gate', 'test', { v: basic.length - missing.length, n: basic.length - missing.length, of: basic.length, goal: basic.length, missing: missing.map((x) => x[2]), hit: [], all: [], bars: basic.map(([id, , name]) => { const n = read.filter((x) => ok(x, id)).length; return [name[0].toUpperCase() + name.slice(1), n, 0, read.length > 1 ? `${n} of ${read.length} repositories` : n ? 'Found' : 'Not found']; }) });
      // Counted only in the repositories where no such check was found.
      const lacks = (id) => keys.filter((k) => { const x = X.repos[prs[k].repo]; return x && !x.checks.includes(id); });
      const open = lacks('rules'), bare = open.filter((k) => isRisky.has(k));
      if (bare.length >= 5) put('rules', 'review', { v: bare.length, n: bare.length, of: open.length, hit: latest(bare), all: open });
      const free = lacks('design'), screens = free.filter((k) => files(k).some((f) => /\.(tsx|jsx|vue|svelte|css|scss)$/.test(f) && !NOT_CODE.test(f)));
      if (screens.length >= ENOUGH) put('looks', 'review', { v: screens.length, n: screens.length, of: free.length, hit: latest(screens), all: free });
      const guards = read.flatMap((x) => x.owned), kept = guards.filter((g) => g[1]), changed = keys.filter((k) => files(k).some(isGuard));
      if (team && guards.length && pc(kept.length, guards.length) < GOALS.owned.flag) put('owned', 'review', { v: pc(kept.length, guards.length), n: kept.length, of: guards.length, hit: latest(changed), all: keys });
    }
    if (all && !read.some((x) => x.offUnread)) { const off = keys.filter((k) => X.off[k]); if (off.length >= 5 && pc(off.length, keys.length) >= GOALS.switchoff.flag) put('switchoff', 'review', { v: pc(off.length, keys.length), n: off.length, of: keys.length, hit: latest(off), all: keys, marks: X.off }); }
  }
  return out;
}

/** What a missing practice says on the page: its figure, what the figure is, the level to reach, why it matters, and what its evidence counts. */
export function saysHabit(h, M) {
  const some = `${h.v}%`, part = ['part100', h.v], up = `${h.goal}%`, latest = 'The latest ones', list = (l, w) => (l || []).map((x, i) => (i && i === l.length - 1 ? ` ${w} ${x}` : i ? `, ${x}` : x)).join('');
  return {
    aireview: () => ({ bold: some, under: 'of pull requests got an AI review', aim: up, pic: part, why: 'AI finds small bugs in minutes. Without it, a person has to look for them, or nobody does.', gain: 'Every pull request would get a first check within minutes.', spots: 'Pull requests with no AI review, out of all of them there', key: ['No AI review', 'Had an AI review'], list: latest }),
    aifirst: () => ({ bold: some, under: 'of the time, AI reviewed before a person did', aim: up, pic: part, why: 'When a person goes first, they spend their time on bugs that AI would have caught.', gain: 'People would review work that has already been checked once.', spots: 'Pull requests a person reviewed before AI did', key: ['A person went first', 'AI went first'], list: latest }),
    brief: () => ({ bold: some, under: 'of pull requests over 50 lines say what they do', aim: up, pic: part, why: 'With no description, a reviewer has to work out what a change is for from its code.', gain: 'Reviewers would know what they are looking at before they open the code.', spots: 'Pull requests with little or no description', key: ['Little or no description', 'Says what it does'], list: latest }),
    risky: () => ({ bold: some, under: 'of the riskiest changes were approved by a person', aim: 'all of them', pic: part, why: 'These touch sign-in, permissions, payments or the shape of your data, where one mistake costs the most.', gain: 'The mistakes that cost the most would always get a second look.', spots: 'Risky changes that merged with no person approving', key: ['No person approved it', 'A person approved it'], list: latest }),
    drafts: () => ({ bold: some, under: 'of pull requests started as a draft', aim: up, pic: part, why: 'A draft gives the agent room to test and fix its own work before it asks for anyone\u2019s time.', gain: 'Reviewers would see work that has already been tried.', spots: 'Pull requests that opened as ready', key: ['Opened as ready', 'Started as a draft'], list: latest }),
    copies: () => ({ bold: some, under: `of the latest ${h.of} pull requests show a running copy`, aim: up, pic: part, why: 'No deployment, preview check or preview link was found on the others. Copies kept anywhere else don\u2019t show on GitHub.', gain: 'Every change could be tried on its own before it merges.', spots: 'Of the latest pull requests, those with no running copy found', key: ['No running copy found', 'Running copy found'], list: latest }),
    reapprove: () => ({ bold: `${h.v} working hours`, under: 'to approve once the changes were made', aim: `${h.goal} hours`, pic: ['pair', [['Now', h.v, 1, `${h.v} hours`], ['Goal', h.goal, 0, `${h.goal} hours`]], 'Until 3 in 4 are approved'], why: 'The work was already done. It only waited for someone to come back to it.', gain: `Work sent back in review would merge sooner. It happened to ${h.of} pull requests.`, spots: 'From the last change to approval, for 3 in 4', list: 'The longest waits' }),
    conflicts: () => ({ bold: some, under: 'of approved pull requests had to take in newer code', aim: `${h.goal}% or less`, pic: part, why: 'Somebody has to come back to finished work, add the latest code and wait for the checks again.', gain: 'Nobody would have to come back to work that is already approved.', spots: 'Approved pull requests that had to take in newer code', key: ['Took in newer code', 'Didn\u2019t have to'], list: latest }),
    gate: () => ({ bold: `${h.n} of ${h.of}`, under: 'basic checks were found', aim: `all ${h.of}`, pic: ['pair', [['Found', h.n, 0, String(h.n)], ['Missing', h.of - h.n, 1, String(h.of - h.n)]], 'Tests, a linter, type checks and a security scan'], why: M.repos.length > 1 ? `Not every repository has ${list(h.missing, 'and')}.` : `The report didn\u2019t find ${list(h.missing, 'or')}.`, gain: 'Mistakes a machine can catch would never reach a person.', spots: 'Which checks were found', list: '' }),
    rules: () => ({ bold: String(h.v), under: 'pull requests touched risky code, with no rule found to guard it', aim: '1 rule', pic: ['pair', [['Risky', h.v, 1, String(h.v)], ['Others', h.of - h.v, 0, String(h.of - h.v)]], 'Pull requests'], why: 'Any one of them could hold the mistake you can\u2019t afford, so people have to read every one with that in mind.', gain: 'Reviewers could stop looking for the worst mistakes, because they could not merge.', spots: 'Pull requests that touched risky code', key: ['Touched risky code', 'Other pull requests'], list: latest }),
    looks: () => ({ bold: String(h.v), under: 'pull requests changed a screen, with no design check found', aim: '1 check', pic: ['pair', [['Changed a screen', h.v, 1, String(h.v)], ['Others', h.of - h.v, 0, String(h.of - h.v)]], 'Pull requests'], why: 'Agents make up colors and sizes that look right in one screenshot and wrong next to everything else.', gain: 'Nobody would have to review a screen for its colors and sizes.', spots: 'Pull requests that changed a screen', key: ['Changed a screen', 'Other pull requests'], list: latest }),
    owned: () => ({ bold: `${h.n} of ${h.of}`, under: 'files that hold your checks have a named owner', aim: 'all of them', pic: part, why: 'Anyone, or any agent, can change a check with no owner, and nobody in particular has to agree.', gain: 'A check could not be weakened without somebody knowing.', spots: 'Pull requests that changed a check', key: ['Changed a check', 'Other pull requests'], list: 'The latest changes to your checks' }),
    switchoff: () => ({ bold: some, under: 'of pull requests switched a check off', aim: `${h.goal}% or less`, pic: part, why: 'Each one leaves a place where the check no longer looks. Some are fair exceptions, so read them before you block any.', gain: `${h.n} pull requests added a line that switches a check off.`, spots: 'Pull requests that switched a check off', key: ['Switched a check off', 'Other pull requests'], list: latest }),
  }[h.id]();
}
