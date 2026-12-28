import { z } from 'zod';
import type { Api } from './feed.ts';
import type { Store } from './kv.ts';
import { KEPT_UNTIL, oldClipsAt, retireOldClips } from './old-clips.ts';

const KEY = 'branches';
const DAY = 24 * 60 * 60 * 1000;
export const CLOSED_FOR = 7 * DAY;

const repoList = z.array(z.object({ full_name: z.string(), default_branch: z.string(), archived: z.boolean(), fork: z.boolean() }));
type Repo = z.infer<typeof repoList>[number];
const branchList = z.array(z.object({ name: z.string(), protected: z.boolean(), commit: z.object({ sha: z.string() }) }));
type Branch = z.infer<typeof branchList>[number];
const time = z.string().transform((text) => Date.parse(text)).nullable();
const pullList = z.array(z.object({ state: z.string(), merged_at: time, closed_at: time, head: z.object({ sha: z.string() }) }));
export type Pulls = z.infer<typeof pullList>;
const distance = z.object({ ahead_by: z.number() });

async function read<T>(api: Api, schema: z.ZodType<T>, repo: string, path: string): Promise<T> {
  const answer = await api(repo, path);
  if (!answer.ok) throw new Error(`GitHub answered ${answer.status} to ${path}`);
  return schema.parse(answer.data);
}

export function finished(sha: string, pulls: Pulls, now: number): 'yes' | 'if on main' | 'no' {
  if (pulls.some((p) => p.state === 'open')) return 'no';
  const last = pulls.filter((p) => p.head.sha === sha);
  if (last.some((p) => p.merged_at !== null || now - (p.closed_at ?? now) > CLOSED_FOR)) return 'yes';
  return pulls.some((p) => p.merged_at !== null) ? 'if on main' : 'no';
}

async function leftOver(api: Api, repo: Repo, { name, commit }: Branch, now: number): Promise<boolean> {
  const owner = repo.full_name.split('/')[0];
  const ref = encodeURIComponent(name);
  const answer = finished(commit.sha, await read(api, pullList, repo.full_name, `/pulls?state=all&per_page=100&head=${owner}:${ref}`), now);
  if (answer === 'no') return false;
  if ((await read(api, pullList, repo.full_name, `/pulls?state=open&base=${ref}`)).length) return false;
  if (answer === 'yes') return true;
  return (await read(api, distance, repo.full_name, `/compare/${encodeURIComponent(repo.default_branch)}...${commit.sha}`)).ahead_by === 0;
}

async function cleanRepo(api: Api, repo: Repo, now: number): Promise<number> {
  const branches = await read(api, branchList, repo.full_name, '/branches?per_page=100');
  if (await retireOldClips(api, repo.full_name, oldClipsAt(branches), now)) console.log(`Old clips of ${repo.full_name}: ${now < KEPT_UNTIL ? 'moved off the branch' : 'deleted'}.`);
  let deleted = 0;
  for (const branch of branches.filter((b) => !b.protected && b.name !== repo.default_branch)) {
    if (!(await leftOver(api, repo, branch, now))) continue;
    const ref = branch.name.split('/').map(encodeURIComponent).join('/');
    if ((await api(repo.full_name, `/git/refs/heads/${ref}`, { method: 'DELETE' })).ok) deleted += 1;
  }
  return deleted;
}

export async function cleanBranches(api: Api, store: Store, now = Date.now()): Promise<string> {
  if (now - Number(await store.get(KEY)) < DAY) return 'Branches were cleaned less than a day ago.';
  await store.put(KEY, String(now));
  const repos = await read(api, repoList, '', '/user/repos?affiliation=owner&per_page=100');
  let deleted = 0;
  let failed = 0;
  for (const repo of repos.filter((r) => !r.archived && !r.fork)) {
    try {
      deleted += await cleanRepo(api, repo, now);
    } catch {
      failed += 1;
    }
  }
  return `Deleted ${deleted} finished branch(es); ${failed} repo(s) could not be checked.`;
}
