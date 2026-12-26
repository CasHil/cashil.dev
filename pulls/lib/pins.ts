import { z } from 'zod';
import type { Api, Target } from './feed.ts';

const PUBLIC = new Set(['CasHil/cashil.dev', 'CasHil/doubletake', 'CasHil/blog', 'CasHil/informatica', 'CasHil/olaf-rs']);
const MOST_FILES = 300;

const files = z.array(z.object({ filename: z.string(), patch: z.string().optional() }));
const range = z.object({ status: z.string(), commits: z.array(z.object({ sha: z.string(), commit: z.object({ message: z.string() }) })), total_commits: z.number(), files });

export interface Pin {
  repo: string;
  from: string;
  to: string;
}

const NAMED = /repository: *([\w.-]+\/[\w.-]+)/;
const USED = /uses: *([\w.-]+\/[\w.-]+)[^@\s]*@([0-9a-f]{40})/;
const CHECKED_OUT = /ref: *([0-9a-f]{40})/;

function commitOn(line: string, named: string): { repo: string; sha: string } | null {
  const [, repo = named, sha = CHECKED_OUT.exec(line)?.[1]] = USED.exec(line) ?? [];
  return sha ? { repo, sha } : null;
}

export function movedPins(patch: string): Pin[] {
  const found: Pin[] = [];
  let named = '';
  let before = { repo: '', sha: '' };
  for (const line of patch.split('\n')) {
    named = NAMED.exec(line)?.[1] ?? named;
    const at = commitOn(line, named);
    if (at && line.startsWith('-')) before = at;
    if (at && line.startsWith('+') && before.repo === at.repo && before.sha !== at.sha) found.push({ repo: at.repo, from: before.sha, to: at.sha });
  }
  return found;
}

async function between(api: Api, repo: string, from: string, to: string): Promise<z.infer<typeof range>> {
  const { ok, status, data } = await api(repo, `/compare/${from}...${to}`);
  if (!ok) throw new Error(`GitHub answered ${status} to what changed in ${repo}. The next run asks again.`);
  return range.parse(data);
}

const cut = (shown: number, all: number, what: string): string[] => (shown < all ? [`Only ${shown} of ${all} ${what} are shown.`] : []);

async function behind(api: Api, { repo, from, to }: Pin): Promise<string> {
  const { status, commits, total_commits: total, files: changed } = await between(api, repo, from, to);
  const onMain = ['identical', 'behind'].includes((await between(api, repo, 'HEAD', to)).status);
  return [
    `# ${repo} from ${from} to ${to}`,
    `The new commit is ${onMain ? '' : 'NOT '}on its main branch, and ${status} compared with the old one.`,
    ...commits.map(({ sha, commit }) => `- ${sha.slice(0, 7)} ${commit.message.split('\n')[0] ?? ''}`),
    ...cut(commits.length, total, 'commits'),
    ...(changed.length >= MOST_FILES ? [`Only the first ${MOST_FILES} files are shown.`] : []),
    ...changed.map(({ filename, patch }) => `--- ${filename}\n${patch ?? '(GitHub shows no text for this file)'}`),
  ].join('\n');
}

export async function behindPins(api: Api, { repo, number }: Target): Promise<string> {
  const changed = files.parse((await api(repo, `/pulls/${number}/files?per_page=100`)).data);
  const pins = changed.flatMap(({ patch = '' }) => movedPins(patch)).filter((pin) => PUBLIC.has(pin.repo));
  const once = new Map(pins.map((pin) => [`${pin.repo} ${pin.from} ${pin.to}`, pin]));
  const texts: string[] = [];
  for (const pin of once.values()) texts.push(await behind(api, pin));
  return texts.join('\n\n');
}
