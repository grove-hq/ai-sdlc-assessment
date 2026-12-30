import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sh } from './lib.mjs';

export const git = (cwd, argv, opts = {}) => sh('git', argv, { cwd, timeout: 120000, ...opts });

/** Whether an address is this very repository on GitHub. */
export const isRemoteOf = (url, repo) => (url.trim().match(/^(?:(?:https?|ssh|git):\/\/(?:[^@/]+@)?github\.com(?::\d+)?\/|(?:[^@/:]+@)?github\.com:)(.+?)(?:\.git)?\/?$/i)?.[1] || '').toLowerCase() === repo.toLowerCase();
/** Whether somebody's own clone can be read as it is. One without the newest change, all its history or its file contents would have to download into itself first, so it is left alone. */
export async function usable(d, tip) {
  if ((await git(d, ['rev-parse', '--is-shallow-repository'])).out.trim() !== 'false' || (await isPartial(d))) return false;
  return !tip || (await git(d, ['cat-file', '-e', `${tip}^{commit}`])).code === 0;
}

// A clone of each repository: one given, one already on this machine, or a new one without file contents. tip: the newest commit it has to hold.
export async function cloneOf(repo, dir, given, tip) {
  const isIt = async (d) => {
    if (!d || !existsSync(d)) return false;
    const r = await git(d, ['config', '--get', 'remote.origin.url']);
    return r.code === 0 && isRemoteOf(r.out, repo);
  };
  // Git names every file from the top of the clone, so work from there even when the script was started in a folder below it. A bare clone has no top.
  const topOf = async (d) => { const r = await git(d, ['rev-parse', '--show-toplevel']); return r.code === 0 && r.out.trim() ? r.out.trim() : d; };
  const whole = async (d) => existsSync(d) && (await git(d, ['rev-parse', '--git-dir'])).code === 0;
  const mine = join(resolve(dir), 'clones', `${repo.replace('/', '__')}.git`);
  for (const d of [typeof given === 'string' ? given : null, process.cwd(), join('/root/github', repo)]) if ((await isIt(d)) && (await usable(d, tip))) return topOf(d);
  // The kit's own clone, so this one may be brought up to date.
  if (await whole(mine)) {
    if (tip && (await git(mine, ['cat-file', '-e', `${tip}^{commit}`])).code !== 0) await git(mine, ['fetch', '--quiet', '--no-tags', '--recurse-submodules=no', 'origin'], { timeout: 600000 });
    return mine;
  }
  mkdirSync(join(resolve(dir), 'clones'), { recursive: true });
  // Two scripts can get here at the same moment. Each clones under a name of its own, and the first to finish gives its clone the shared one, so neither ever reads half a clone.
  const part = `${mine}.${process.pid}`, how = ['--bare', '--filter=blob:none', '--quiet'];
  let r = await sh('gh', ['repo', 'clone', repo, part, '--', ...how], { timeout: 600000 });
  // gh asks GitHub's API about the repository first, and fails when the hour's requests are used up. Git itself has no such limit.
  if (r.code !== 0) { rmSync(part, { recursive: true, force: true }); r = await sh('git', ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', '-c', 'core.askPass=true', 'clone', ...how, `https://github.com/${repo}.git`, part], { timeout: 600000 }); }
  if (r.code === 0 && !existsSync(mine)) try { renameSync(part, mine); } catch { /* the other one got there first */ }
  rmSync(part, { recursive: true, force: true });
  return (await whole(mine)) ? mine : null;
}

/** Whether a clone was made without file contents. Git then downloads each one the moment something reads it, in a request of its own, which takes many minutes over a whole window. */
export const isPartial = async (d) => (await git(d, ['config', '--get', 'remote.origin.promisor'])).out.trim() === 'true';
/** Downloads these file contents in one go. */
export async function fetchAll(d, ids) {
  for (let i = 0; i < ids.length; i += 20000) {
    await git(d, ['-c', 'fetch.negotiationAlgorithm=noop', 'fetch', 'origin', '--no-tags', '--no-write-fetch-head', '--recurse-submodules=no', '--filter=blob:none', '--stdin'], { input: `${ids.slice(i, i + 20000).join('\n')}\n`, timeout: 600000 });
  }
}
