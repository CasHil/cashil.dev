import { z } from 'zod';
import type { Api } from './feed.ts';
import { BRAKE, HOME, openWith, QUESTION } from './learn.ts';

const CRASHED = 'crashed';
const STALE_AFTER_MS = 9 * 24 * 60 * 60_000;

interface Guard {
  name: string;
  repo: string;
  workflow: string;
  branch: string;
  survivorsAreFine: boolean;
}

const EXAM: Guard = { name: "the reading agent's exam", repo: 'CasHil/cashil.dev', workflow: 'exam.yml', branch: 'main', survivorsAreFine: false };
const WEEKLY = { name: 'the weekly mutation run', workflow: 'mutation.yml', branch: 'main', survivorsAreFine: true };
const TESTS: Partial<Record<string, Guard>> = {
  'CasHil/cashil.dev': { ...WEEKLY, repo: 'CasHil/cashil.dev' },
  'CasHil/blog': { ...WEEKLY, repo: 'CasHil/blog' },
  'CasHil/informatica': { ...WEEKLY, repo: 'CasHil/informatica' },
  'CasHil/olaf-rs': { ...WEEKLY, repo: 'CasHil/olaf-rs', workflow: 'mutants.yml', branch: 'master' },
};

const runs = z.object({ workflow_runs: z.array(z.object({ id: z.number(), status: z.string(), conclusion: z.string().nullable(), created_at: z.string() })) });
const issues = z.array(z.object({ body: z.string().nullish(), labels: z.array(z.object({ name: z.string() })) }));

async function listedSurvivors(api: Api, repo: string, run: number): Promise<boolean> {
  const open = issues.parse((await api(repo, '/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100')).data);
  return open.some(({ body, labels }) => body?.includes(`/actions/runs/${run}`) === true && !labels.some(({ name }) => name === CRASHED));
}

async function problemWith(api: Api, guard: Guard, now: number): Promise<string | null> {
  const { workflow_runs: [last] } = runs.parse((await api(guard.repo, `/actions/workflows/${guard.workflow}/runs?branch=${guard.branch}&per_page=1`)).data);
  if (!last) return 'never ran';
  if (now - Date.parse(last.created_at) > STALE_AFTER_MS) return 'is over nine days old';
  if (last.status !== 'completed') return 'is still running';
  if (last.conclusion === 'success') return null;
  const finished = guard.survivorsAreFine && last.conclusion === 'failure' && await listedSurvivors(api, guard.repo, last.id);
  return finished ? null : 'did not finish well';
}

export async function whyStopped(api: Api, repo: string, now: number): Promise<string | null> {
  try {
    if ((await openWith(api, BRAKE)).length > 0) return `an issue in ${HOME} has the label ${BRAKE}`;
    if ((await openWith(api, QUESTION)).some((title) => title.includes(`${repo}#`))) return 'an undone merge in this repo is not in the exam yet';
    for (const guard of [EXAM, TESTS[repo]]) {
      const problem = guard && await problemWith(api, guard, now);
      if (problem) return `${guard.name} ${problem}`;
    }
    return null;
  } catch {
    return 'its guards could not be read';
  }
}
