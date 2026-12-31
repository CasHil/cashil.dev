import { z } from 'zod';
import type { Api, Target } from './feed.ts';
import { flush, type Fetcher, type Store } from './kv.ts';
import type { Undone } from './learn.ts';
import { changedLive, livePages } from './live.ts';
import { REPOS } from './repos.ts';
import type { Versions } from './versions.ts';

const KEY = 'watching';
const NO_RUNS_MS = 30 * 60_000;
const SECOND_LOOK_MS = 5 * 60_000;
const FAILED = new Set(['failure', 'timed_out', 'startup_failure']);

const watched = z.object({
  repo: z.string(),
  number: z.number(),
  sha: z.string(),
  at: z.number(),
  before: z.record(z.string(), z.string()),
  struck: z.number().nullable(),
  undo: z.number().nullable(),
  liveBefore: z.string().nullable().default(null),
  rolledBack: z.object({ from: z.string(), to: z.string() }).nullable().default(null),
  onGreen: z.boolean().default(true),
});
export type Watched = z.infer<typeof watched>;

const runList = z.object({ workflow_runs: z.array(z.object({ id: z.number(), name: z.string().nullish(), event: z.string(), status: z.string(), conclusion: z.string().nullable() })) });
const commit = z.object({ sha: z.string(), parents: z.array(z.object({ sha: z.string() })) });
const dated = z.object({ sha: z.string(), commit: z.object({ committer: z.object({ date: z.string() }) }) });
const repository = z.object({ default_branch: z.string() });
const opened = z.object({ number: z.number(), state: z.string().optional(), merged: z.boolean().optional(), head: z.object({ sha: z.string() }) });

export type Revert = (commit: { repo: string; sha: string; onto: string; branch: string; message: string }) => void;

export interface Watching {
  api: Api;
  store: Store;
  fetcher: Fetcher;
  versions: Versions;
  now: number;
  revert: Revert;
}

type Look = { state: 'wait' } | { state: 'good' } | { state: 'bad'; why: string; rerun: number[] };

export async function watchedMerges(store: Pick<Store, 'get'>): Promise<Watched[]> {
  return z.array(watched).parse(JSON.parse((await store.get(KEY)) ?? '[]'));
}

export const saveWatched = async (store: Store, all: Watched[]): Promise<void> => store.put(KEY, JSON.stringify(all));

export const busy = (all: Watched[], repo: string): boolean => all.some((w) => w.repo === repo);

async function read<T>(api: Api, schema: z.ZodType<T>, repo: string, path: string): Promise<T> {
  const answer = await api(repo, path);
  if (!answer.ok) throw new Error(`GitHub answered ${answer.status} to ${path} in ${repo}`);
  return schema.parse(answer.data);
}

type Run = z.infer<typeof runList>['workflow_runs'][number];

const runsOn = async (api: Api, repo: string, sha: string): Promise<Run[]> =>
  (await read(api, runList, repo, `/actions/runs?head_sha=${sha}&per_page=100`)).workflow_runs.filter((run) => run.event === 'push');

async function mainNow(api: Api, repo: string, now: number): Promise<'running' | 'green' | 'red'> {
  const { sha, commit: { committer: { date } } } = await read(api, dated, repo, '/commits/HEAD');
  const runs = await runsOn(api, repo, sha);
  if (runs.length === 0) return now - Date.parse(date) < NO_RUNS_MS ? 'running' : 'green';
  if (runs.some((run) => run.status !== 'completed')) return 'running';
  return runs.every((run) => run.conclusion === 'success' || run.conclusion === 'skipped') ? 'green' : 'red';
}

const UNREADABLE = "its live site can't be read, so a break wouldn't show or couldn't be rolled back";
const STILL_RUNNING = 'the last change on main is still going live, so the site before this one is not known yet';

async function siteNow({ fetcher, versions }: Pick<Watching, 'fetcher' | 'versions'>, repo: string): Promise<Pick<Watched, 'before' | 'liveBefore'> | null> {
  const { site, pagesProject } = REPOS[repo] ?? {};
  if (!site) return { before: {}, liveBefore: null };
  const before = await livePages(site, fetcher);
  if (Object.keys(before).length === 0) return null;
  if (!pagesProject) return { before, liveBefore: null };
  const live = await versions.live(pagesProject).catch(() => null);
  return live && { before, liveBefore: live.id };
}

export async function watch(jobs: Omit<Watching, 'store' | 'revert'>, { repo, number }: Target): Promise<Watched | string> {
  const main = REPOS[repo]?.site ? await mainNow(jobs.api, repo, jobs.now) : 'green';
  if (main === 'running') return STILL_RUNNING;
  const site = await siteNow(jobs, repo);
  return site ? { repo, number, sha: '', at: jobs.now, ...site, struck: null, undo: null, rolledBack: null, onGreen: main === 'green' } : UNREADABLE;
}

const failing = (runs: Run[]): Run[] => runs.filter((run) => FAILED.has(run.conclusion ?? ''));

async function brokenRuns(api: Api, repo: string, parent: string | undefined, runs: Run[]): Promise<Run[]> {
  const bad = failing(runs);
  if (bad.length === 0 || !parent) return bad;
  const already = new Set(failing(await runsOn(api, repo, parent)).map((run) => run.name));
  return bad.filter((run) => !already.has(run.name));
}

type Repair = 'none' | 'running' | 'done';

async function repairOf(api: Api, repo: string, tip: string, broken: Run[]): Promise<Repair> {
  const names = new Set(broken.map((run) => run.name));
  const now = (await runsOn(api, repo, tip)).filter((run) => names.has(run.name));
  if (now.some((run) => run.status !== 'completed')) return 'running';
  return now.length === names.size && now.every((run) => run.conclusion === 'success') ? 'done' : 'none';
}

async function brokenChecks(api: Api, w: Watched, tip: string, broken: Run[]): Promise<Look | null> {
  if (broken.length === 0) return null;
  const why = `${broken.map((run) => run.name ?? run.id).join(', ')} failed on the merge`;
  if (tip === w.sha) return { state: 'bad', why, rerun: broken.map((run) => run.id) };
  const repair = await repairOf(api, w.repo, tip, broken);
  if (repair === 'running') return { state: 'wait' };
  return repair === 'done' ? null : { state: 'bad', why, rerun: [] };
}

async function look({ api, fetcher, now }: Watching, w: Watched, tip: string): Promise<Look> {
  const runs = await runsOn(api, w.repo, w.sha);
  if (runs.some((run) => run.status !== 'completed') || (runs.length === 0 && now - w.at < NO_RUNS_MS)) return { state: 'wait' };
  const { parents } = await read(api, commit, w.repo, `/commits/${w.sha}`);
  const failed = await brokenChecks(api, w, tip, await brokenRuns(api, w.repo, parents[0]?.sha, runs));
  if (failed) return failed;
  const changed = await changedLive(w.before, { sameText: w.onGreen && tip === w.sha }, fetcher);
  return changed.length > 0 ? { state: 'bad', why: `these pages broke or changed: ${changed.slice(0, 5).join(', ')}`, rerun: [] } : { state: 'good' };
}

const bodyOf = ({ number }: Watched, why: string): string => [
  '## Summary', `Undoes #${number}, which merged by itself: ${why}.`,
  '## Criteria', 'None: the site goes back to what it was.',
  '## Evidence', `- **Before:** ${why}\n- **After:** main has the files it had before #${number}`,
  '## Merge Danger', '**Door:** two-way\n\n**Blast Radius:** only what the undone change touched',
].join('\n\n');

async function startUndo({ api, revert }: Watching, w: Watched, onto: string, why: string): Promise<number> {
  const branch = `undo/${w.number}-${w.sha.slice(0, 7)}`;
  revert({ repo: w.repo, sha: w.sha, onto, branch, message: `Undo #${w.number}\n\nThis reverts commit ${w.sha}.` });
  const made = await api(w.repo, '/pulls', { method: 'POST', body: JSON.stringify({ title: `Undo #${w.number}`, head: branch, base: onto, body: bodyOf(w, why) }) });
  if (!made.ok) throw new Error(`GitHub answered ${made.status} to the undo of ${w.repo}#${w.number}`);
  const { number } = opened.parse(made.data);
  await api(w.repo, `/issues/${w.number}/comments`, { method: 'POST', body: JSON.stringify({ body: `Undone in #${number}: ${why}.` }) });
  return number;
}

type Save = (w: Watched) => Promise<void>;

async function rollBack({ versions }: Watching, w: Watched, save: Save, said: string[]): Promise<Watched> {
  const pagesProject = REPOS[w.repo]?.pagesProject;
  if (!pagesProject || !w.liveBefore) return w;
  let noted = w;
  try {
    const live = await versions.live(pagesProject);
    if (live.commit !== w.sha) return w;
    noted = { ...w, rolledBack: { from: live.id, to: w.liveBefore } };
    await save(noted);
    await versions.show(pagesProject, w.liveBefore);
    said.push(`${w.repo}#${w.number}: the site shows the version from before it again.`);
  } catch (error) {
    said.push(`${w.repo}#${w.number}: the site may not show the version from before it. ${String(error)}`);
  }
  return noted;
}

async function showsOldVersion({ versions }: Watching, w: Watched): Promise<boolean> {
  const pagesProject = REPOS[w.repo]?.pagesProject;
  return pagesProject !== undefined && w.rolledBack !== null && (await versions.live(pagesProject)).id === w.rolledBack.to;
}

async function showMergeAgain(jobs: Watching, w: Watched): Promise<void> {
  const pagesProject = REPOS[w.repo]?.pagesProject;
  if (pagesProject && w.rolledBack && await showsOldVersion(jobs, w)) await jobs.versions.show(pagesProject, w.rolledBack.from);
}

type Stepped = { left: Watched | null; undone: boolean; kept?: boolean };
const gone: Stepped = { left: null, undone: true };
const stays = (left: Watched | null): Stepped => ({ left, undone: false });

async function finishUndo(jobs: Watching, w: Watched, undo: number): Promise<Stepped> {
  const { api } = jobs;
  const pr = await read(api, opened, w.repo, `/pulls/${undo}`);
  if (pr.merged) return gone;
  if (pr.state === 'closed') {
    await showMergeAgain(jobs, w);
    return { left: null, undone: false, kept: true };
  }
  const done = await api(w.repo, `/pulls/${undo}/merge`, { method: 'PUT', body: JSON.stringify({ sha: pr.head.sha, merge_method: 'merge' }) });
  return done.ok ? gone : stays({ ...w, undo });
}

async function undoNow(jobs: Watching, w: Watched, main: string, why: string): Promise<Stepped> {
  return finishUndo(jobs, w, await startUndo(jobs, w, main, why));
}

async function step(jobs: Watching, w: Watched, save: Save, said: string[]): Promise<Stepped> {
  const { api, now } = jobs;
  if (w.undo !== null) return finishUndo(jobs, w, w.undo);
  const { default_branch: main } = await read(api, repository, w.repo, '');
  if (await showsOldVersion(jobs, w)) return undoNow(jobs, w, main, 'it broke main or the live site');
  const { sha: tip } = await read(api, commit, w.repo, `/commits/${main}`);
  const seen = await look(jobs, w, tip);
  if (seen.state === 'good') return stays(null);
  if (seen.state === 'wait') return stays(w);
  if (w.struck === null) {
    await Promise.all(seen.rerun.map((id) => api(w.repo, `/actions/runs/${id}/rerun-failed-jobs`, { method: 'POST' })));
    return stays({ ...w, struck: now });
  }
  if (now - w.struck < SECOND_LOOK_MS) return stays(w);
  const rolled = await rollBack(jobs, w, save, said);
  return undoNow(jobs, rolled, main, seen.why).catch((error: unknown) => {
    said.push(`${w.repo}#${w.number}: ${String(error)}`);
    return stays(rolled);
  });
}

export interface Looked {
  watching: Watched[];
  undone: Undone[];
  said: string[];
}

function ending({ undone, kept }: Stepped): string {
  if (undone) return 'is undone';
  return kept ? 'stays, because its undo was closed' : 'is live and healthy';
}

export async function lookAfter(jobs: Watching): Promise<Looked> {
  const all = await watchedMerges(jobs.store);
  const looked: Looked = { watching: [], undone: [], said: [] };
  for (const w of all) {
    const name = `${w.repo}#${w.number}`;
    const save: Save = async (changed) => {
      await saveWatched(jobs.store, all.map((other) => (other === w ? changed : other)));
      await flush(jobs.store);
    };
    const stepped = await step(jobs, w, save, looked.said).catch((error: unknown) => {
      looked.said.push(`${name}: ${String(error)}`);
      return stays(w);
    });
    if (stepped.undone) looked.undone.push(w);
    if (stepped.left) looked.watching.push(stepped.left);
    else looked.said.push(`${name} ${ending(stepped)}.`);
  }
  return looked;
}
