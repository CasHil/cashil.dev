import { z } from 'zod';
import { sendToFixer } from './autofix.ts';
import { digest } from './card.ts';
import type { Api, Target } from './feed.ts';
import { startOf } from './stacks.ts';
import { MAX_STOPS, type Asked } from './unreviewed.ts';

const MARK = '<!-- pulls: judged -->';
const READER = 'CasHil-agent';
const START_OVER = 'This is the third version that was stopped, so it isn\'t read again. Don\'t patch it once more: rethink the approach, or split it, and open a new pull request that starts from there.';
const LEFT_FOR_AGENT = 'needs-agent';

const answer = z.object({ pass: z.boolean(), problem: z.string() });
export type Answered = z.infer<typeof answer>;
export const answerSchema = z.toJSONSchema(answer, { target: 'draft-7' });
const check = z.object({ holds: z.boolean(), why: z.string() });
type Checked = z.infer<typeof check>;
export const checkSchema = z.toJSONSchema(check, { target: 'draft-7' });
const pull = z.object({ title: z.string(), body: z.string().nullish(), head: z.object({ sha: z.string() }), base: z.object({ ref: z.string(), repo: z.object({ default_branch: z.string() }).nullish() }) });
const comments = z.array(z.object({ body: z.string(), user: z.object({ login: z.string() }) }));

function structured<T>(schema: z.ZodType<T>, stdout: string): T | null {
  try {
    const result = z.object({ is_error: z.boolean(), structured_output: schema }).safeParse(JSON.parse(stdout)).data;
    return result && !result.is_error ? result.structured_output : null;
  } catch {
    return null;
  }
}

export const readAnswer = (stdout: string): Answered | null => structured(answer, stdout);
export const readCheck = (stdout: string): Checked | null => structured(check, stdout);

interface Readers {
  read: () => Answered | null;
  check: (problem: string) => Checked | null;
}

export function decide({ read, check: confirm }: Readers): { answer: Answered | null; reads: string } {
  const first = read();
  if (!first || first.pass) return { answer: first, reads: 'Read once.' };
  if (confirm(first.problem)?.holds !== false) return { answer: first, reads: 'Stopped, and a second reader agrees or can\'t tell.' };
  return { answer: read(), reads: 'Stopped, but a second reader disproved the reason, so it was read afresh.' };
}

async function stopsSaid(api: Api, { repo, number }: Target): Promise<string[]> {
  const said = comments.parse((await api(repo, `/issues/${number}/comments?per_page=100`)).data);
  return said.filter(({ body, user }) => user.login === READER && body.includes(MARK)).map(({ body }) => body.replace(MARK, '').trim());
}

export async function describe(api: Api, { repo, number, sha }: Pick<Asked, 'repo' | 'number' | 'sha'>): Promise<{ text: string; base: string; description: string; earlier: string; start: string }> {
  const { title, body, head, base } = pull.parse((await api(repo, `/pulls/${number}`)).data);
  if (head.sha !== sha) throw new Error('It got new commits. The next run asks again.');
  const stacked = base.repo && base.ref !== base.repo.default_branch;
  const start = stacked ? await startOf(api, repo, base.ref, sha) : '';
  if (start === undefined) throw new Error('GitHub didn\'t say where this branch starts. The next run asks again.');
  return { text: `# ${title}\n\n${body ?? ''}`, base: base.ref, description: digest(body), earlier: (await stopsSaid(api, { repo, number })).join('\n\n'), start };
}

const plain = (text: string): string => text.replace(/sk-ant-[\w-]+/g, '…').replaceAll('<', '&lt;').replaceAll('@', '@\u200B');

export async function tell(api: Api, { repo, number }: Target, problem: string): Promise<string> {
  const last = (await stopsSaid(api, { repo, number })).length + 1 >= MAX_STOPS;
  const reason = plain(problem);
  await api(repo, `/issues/${number}/comments`, { method: 'POST', body: JSON.stringify({ body: `${MARK}\nA fresh read of this change found a problem, so it doesn't merge yet:\n\n${reason}${last ? `\n\n${START_OVER}` : ''}` }) });
  if (!last) return (await sendToFixer(api, { repo, number }, `A fresh read of this PR found a problem. Solve it at the cause, in the change or its description:\n\n${reason}`)).note;
  await api(repo, `/issues/${number}/labels`, { method: 'POST', body: JSON.stringify({ labels: [LEFT_FOR_AGENT] }) });
  return `left for the next quality run, as ${LEFT_FOR_AGENT}`;
}
