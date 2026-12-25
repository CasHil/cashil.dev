import { z } from 'zod';
import type { Card } from './card.ts';
import type { Api } from './feed.ts';

const compared = z.object({ merge_base_commit: z.object({ sha: z.string() }) });
const blob = z.object({ sha: z.string() });

const workflowsIn = (files: string[]): string[] => files.filter((file) => file.startsWith('.github/workflows/'));

export async function mixedWorkflows(api: Api, repo: string, { main, head, files }: { main: string; head: string; files: string[] }): Promise<string[]> {
  const workflows = workflowsIn(files);
  if (workflows.length === 0) return [];
  const base = compared.safeParse((await api(repo, `/compare/${main}...${head}?per_page=1`)).data).data?.merge_base_commit.sha;
  if (!base) return [];
  const versionAt = async (file: string, ref: string): Promise<string | undefined> => blob.safeParse((await api(repo, `/contents/${file}?ref=${ref}`)).data).data?.sha;
  const mixed = await Promise.all(workflows.map(async (file) => {
    const [before, inPr, onMain] = await Promise.all([base, head, main].map((ref) => versionAt(file, ref)));
    return onMain !== before && onMain !== inPr;
  }));
  return workflows.filter((_, i) => mixed[i]);
}

export const MERGE_IN = 'The fixer can\'t merge a branch in: this is left for an agent or a person.';

export const mixedProblem = (files: string[]): string => `Main also changed ${files.join(' and ')}, and the key that merges may not make a new version of a workflow: merge main into this branch. ${MERGE_IN}`;

export function onePerWorkflow(cards: Card[]): Card[] {
  const taken = new Set<string>();
  return cards.filter(({ repo, files }) => {
    const names = workflowsIn(files).map((file) => `${repo}/${file}`);
    if (names.some((name) => taken.has(name))) return false;
    for (const name of names) taken.add(name);
    return true;
  });
}
