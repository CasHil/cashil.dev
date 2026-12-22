import { z } from 'zod';
import type { Api } from './feed.ts';
import { rowsOf, type Numbers } from './numbers.ts';

const REPORT = { repo: 'CasHil/home', branch: 'review-numbers', file: 'README.md' };
const REF = `/git/refs/heads/${REPORT.branch}`;
const made = z.object({ sha: z.string() });
const stored = z.object({ content: z.string() });

export function reportOf(numbers: Numbers): string {
  const rows = rowsOf(numbers).map(({ label, now, before }) => `| ${label} | ${now} | ${before} |`);
  return ['# Review numbers', '', '| | Last 7 days | The week before |', '| --- | --- | --- |', ...rows, ''].join('\n');
}

async function create(api: Api, path: string, body: object): Promise<string> {
  const answer = await api(REPORT.repo, path, { method: 'POST', body: JSON.stringify(body) });
  if (!answer.ok) throw new Error(`GitHub answered ${answer.status} to ${path} in ${REPORT.repo}`);
  return made.parse(answer.data).sha;
}

async function current(api: Api): Promise<string | null> {
  const found = stored.safeParse((await api(REPORT.repo, `/contents/${REPORT.file}?ref=${REPORT.branch}`)).data).data;
  return found ? Buffer.from(found.content, 'base64').toString('utf8') : null;
}

export async function publish(api: Api, numbers: Numbers): Promise<string> {
  const content = reportOf(numbers);
  const old = await current(api);
  if (old === content) return 'Numbers page unchanged.';
  const tree = await create(api, '/git/trees', { tree: [{ path: REPORT.file, mode: '100644', type: 'blob', content }] });
  const sha = await create(api, '/git/commits', { message: 'Update the review numbers', tree, parents: [] });
  const moved = old === null
    ? await api(REPORT.repo, '/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${REPORT.branch}`, sha }) })
    : await api(REPORT.repo, REF, { method: 'PATCH', body: JSON.stringify({ sha, force: true }) });
  if (!moved.ok) throw new Error(`GitHub answered ${moved.status} when moving ${REPORT.branch}`);
  return 'Numbers page updated.';
}
