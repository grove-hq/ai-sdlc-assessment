// Where a team can keep a plan outside GitHub, and how to tell which one a text points to.
// Each plan gets a short name that is safe as a file name, such as ENG-12, SC-345 or NOTION-1f2e..., so the agent can save it as tracker-plans/<NAME>.md.

const up = (s) => s.toUpperCase();
// Tickets, and the projects that hold them. A link is enough: nobody pastes one by accident the way "UTF-8" turns up in a title.
const TICKETS = [
  [/https?:\/\/linear\.app\/[^\s/)]+\/issue\/([a-z][a-z0-9]*-\d+)/gi, (m) => up(m[1])],
  [/https?:\/\/linear\.app\/[^\s/)]+\/project\/([a-z0-9-]+)/gi, (m) => `LINEAR-PROJECT-${m[1].match(/[0-9a-f]{8,}$/i)?.[0] || m[1]}`],
  [/https?:\/\/[^\s/)]+(?:\/[^\s/)?]+)?\/browse\/([a-z][a-z0-9_]*-\d+)/gi, (m) => up(m[1])],
  [/https?:\/\/[^\s/)]+\.atlassian\.net\/[^\s)]*[?&]selectedIssue=([a-z][a-z0-9_]*-\d+)/gi, (m) => up(m[1])],
  [/https?:\/\/app\.shortcut\.com\/[^\s/)]+\/story\/(\d+)/gi, (m) => `SC-${m[1]}`],
  [/https?:\/\/app\.shortcut\.com\/[^\s/)]+\/epic\/(\d+)/gi, (m) => `SC-EPIC-${m[1]}`],
  // ClickUp's own ids are letters and numbers. A team can also give its tasks keys such as DEV-12.
  [/https?:\/\/app\.clickup\.com\/t\/(?:\d+\/)?([a-z][a-z0-9]*-\d+)(?![\w-])/gi, (m) => up(m[1])],
  [/https?:\/\/app\.clickup\.com\/t\/(?:\d+\/)?([a-z0-9]{6,})(?![\w-])/gi, (m) => `CU-${up(m[1])}`],
  [/https?:\/\/app\.asana\.com\/1\/\d+\/(?:[^\s)]*?\/)?task\/(\d+)/gi, (m) => `ASANA-${m[1]}`],
  [/https?:\/\/app\.asana\.com\/0\/\d+\/(\d{6,})/gi, (m) => `ASANA-${m[1]}`],
  [/https?:\/\/(?:3|app)\.basecamp\.com\/\d+\/(?:buckets|projects)\/\d+\/[a-z_/]+\/(\d+)/gi, (m) => `BASECAMP-${m[1]}`],
  [/https?:\/\/trello\.com\/c\/([a-z0-9]+)/gi, (m) => `TRELLO-${m[1]}`],
];
// Pages people write specs in. A ticket often holds one line and a link to one of these.
const PAGES = [
  [/https?:\/\/(?:www\.|app\.)?notion\.(?:so|com)\/[^\s)\]>"]*?([0-9a-f]{32})(?![0-9a-f])/gi, (m) => `NOTION-${m[1].toLowerCase()}`],
  [/https?:\/\/[^\s/)]+\.notion\.site\/[^\s)\]>"]*?([0-9a-f]{32})(?![0-9a-f])/gi, (m) => `NOTION-${m[1].toLowerCase()}`],
  [/https?:\/\/[^\s/)]+\/wiki\/spaces\/[^\s/)]+\/pages\/(\d+)/gi, (m) => `CONFLUENCE-${m[1]}`],
  [/https?:\/\/docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([\w-]{20,})/gi, (m) => `GDOC-${m[1]}`],
  [/https?:\/\/linear\.app\/[^\s/)]+\/document\/([a-z0-9-]+)/gi, (m) => `LINEAR-DOC-${m[1].match(/[0-9a-f]{8,}$/i)?.[0] || m[1]}`],
  [/https?:\/\/coda\.io\/d\/([\w-]+)/gi, (m) => `CODA-${m[1]}`],
];

const all = (list, text) => {
  const found = list.flatMap(([re, name]) => [...(text || '').matchAll(re)].map((m) => ({ at: m.index, name: name(m), url: m[0] }))).sort((a, b) => a.at - b.at);
  return [...new Map(found.reverse().map((x) => [x.name, x])).values()].reverse();
};
/** Every ticket or project a text links to, in the order it links them. */
export const ticketsIn = (text) => all(TICKETS, text);
/** Every page a spec could be on that a text links to. */
export const pagesIn = (text) => all(PAGES, text);
// The tool a link belongs to, by the names "Ignore tags from:" takes.
const TOOL = [['linear', /linear\.app/i], ['shortcut', /shortcut\.com/i], ['asana', /asana\.com/i], ['clickup', /clickup\.com/i], ['basecamp', /basecamp\.com/i], ['trello', /trello\.com/i], ['jira', /\/browse\/|selectedIssue=/i]];
const toolOf = (url) => TOOL.find(([, re]) => re.test(url))?.[0];
// Every tool a plan can be in, as a founder would name it, with what gives it away.
const NAMED = [['Linear', /linear\.app\//i], ['Jira', /\/browse\/[a-z][a-z0-9_]*-\d|[?&]selectedIssue=/i], ['Grove', /grovehq\.app\/|<!--\s*grove:/i], ['Shortcut', /app\.shortcut\.com\//i], ['Asana', /app\.asana\.com\//i], ['ClickUp', /app\.clickup\.com\//i], ['Basecamp', /basecamp\.com\/\d/i], ['Trello', /trello\.com\/c\//i], ['Notion', /notion\.(?:so|com|site)\//i], ['Confluence', /\/wiki\/spaces\//i], ['Google Docs', /docs\.google\.com\/document\//i], ['Coda', /coda\.io\/d\//i]];
/** The tools the pull requests link to, as [name, how many of them do], most first. texts: one for each pull request. ignore: names from "Ignore tags from:". */
export const toolsIn = (texts, ignore = new Set()) => NAMED.filter(([n]) => !ignore.has(n.toLowerCase())).map(([n, re]) => [n, texts.filter((t) => re.test(t || '')).length]).filter(([, k]) => k).sort((a, b) => b[1] - a[1]);
/** What the agent is told, so it can name the tools when it asks the founder. keys: the starts of ticket names seen, whose tool the pull requests may not say. */
export const askAbout = (tools, keys, of) => `TRACKERS: ${tools.length ? tools.map(([n, k], i) => `${n} in ${k}${i ? '' : ` of the ${of} pull requests`}`).join(', ') : 'none linked'}. ${keys.length ? `Ticket names start with ${keys.join(', ')}. ` : ''}Ask before you open any, as step 3 of guide/run.md says.`;
// Anybody can put an address in a pull request, so one is repeated to the agent only when it is on a tool named here. A ticket on any other address keeps its name.
const HOSTS = /^(?:linear\.app|[\w-]+\.atlassian\.net|app\.shortcut\.com|app\.clickup\.com|app\.asana\.com|(?:3|app)\.basecamp\.com|trello\.com|(?:(?:www|app)\.)?notion\.(?:so|com)|[\w-]+\.notion\.site|docs\.google\.com|coda\.io)$/i;
export const shown = (url) => { try { const u = new URL(url); return u.protocol === 'https:' && !u.username && !u.port && HOSTS.test(u.hostname) ? url : ''; } catch { return ''; } };
/** The plan a pull request points to by link: its ticket, or failing that the page it links to. Tools the founder asked to ignore are skipped. */
export const linkedPlan = (text, ignore = new Set()) => ticketsIn(text).find((l) => !ignore.has(toolOf(l.url))) || pagesIn(text).find((l) => !ignore.has(toolOf(l.url))) || null;
/** ClickUp writes CU-86abc1 in branches and titles. It has letters after the dash, so the usual key rule misses it. */
export const clickupIn = (text) => { const m = (text || '').match(/(?<![\w-])CU-((?=[a-z0-9]*\d)[a-z0-9]{6,})(?![a-z0-9])/i); return m ? `CU-${up(m[1])}` : null; };

/**
 * Whether a piece of new work is left out because its plan is somewhere nobody here opened: "plan" for the ticket itself, "page" for one it hands the spec to, or null.
 * One the founder never said yes to counts the same as one that wouldn't open. Marking either as missing would blame the team for the report's own blind spot.
 * before: whether anything written before the build could be read. after: how long the longest description from after it is.
 */
export const leftOut = (x, before, after) => (!before && x.plan && !x.late && (x.unopened || !x.asked) ? 'plan'
  : (x.pages || []).some((p) => p.from === 'plan' && (p.closed || p.missing)) ? 'page'
    : x.plan && !x.late && !before && after <= 40 ? 'plan' : null);

/**
 * What the agent saved for a plan. The first lines can say what became of it:
 * "Edited: DATE" when it changed later, "Written: TIME" when it was first written, "Not opened: why", "Not a plan: why", and "Above: none" when nothing sits above it.
 */
export function readSaved(text) {
  const head = {}, rest = (text || '').replace(/^\uFEFF/, '').split('\n');
  for (let m; rest.length && ((m = rest[0].match(/^(Edited|Written|Not opened|Not a plan|Above):\s*(.*)$/i)) || !rest[0].trim()); rest.shift()) if (m) head[m[1].toLowerCase()] = m[2].trim();
  return { edited: head.edited?.match(/^\d{4}-\d\d-\d\d/)?.[0] || null, written: head.written?.match(/^\d{4}-\d\d-\d\d\S*/)?.[0] || null, closed: 'not opened' in head, other: 'not a plan' in head, top: /^none\b/i.test(head.above || ''), text: rest.join('\n').trim() };
}
