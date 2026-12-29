// Decision records, often called ADRs: which files are one, and which ones a text names by number.
// A record says how something will be built and what was ruled out. Who the work is for, and what they get, belong in a ticket, an issue or a spec.

const DOC = /\.(md|mdx|txt|rst|adoc)$/i;
/** Whether a path is a decision record: any numbered document in a folder of them, or a file called adr-12 anywhere. An unnumbered page in "decisions" can be a product decision, so it stays a plan. */
export const isRecord = (path) => DOC.test(path) && (/(^|\/)adrs?\/(?!.*\/?(readme|index|template)\.\w+$)/i.test(path) || /(^|\/)(decisions?|decision-records?|architecture-decisions?)\/(.*\/)?\d+[-_.][^/]*$/i.test(path) || /(^|\/)adr[-_ ]?\d+[^/]*$/i.test(path));

/** The number of a record, from its file name. */
export const numberOf = (path) => { const m = path.split('/').at(-1).match(/^(?:adr[-_ ]?)?0*(\d+)(?=\D)/i); return m ? +m[1] : null; };

/** The numbers of the records a text names, in the order it names them: "ADR 0010", "ADR-10", "adr/0010-one-gate.md". */
export const recordsIn = (text) => [...new Set([...String(text).matchAll(/(?<![\w-])ADRs?(?:[\s#_:-]{1,2}|\/)0*(\d{1,4})(?!\d)/gi)].map((m) => +m[1]))];

/** The file for a number, out of a repository's paths. Null when none has it, or more than one does. */
export const recordFor = (n, paths) => { const l = paths.filter((p) => isRecord(p) && numberOf(p) === n); return l.length === 1 ? l[0] : null; };
