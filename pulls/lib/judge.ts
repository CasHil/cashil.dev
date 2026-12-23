import { z } from 'zod';
import { sendToFixer } from './autofix.ts';
import { digest } from './card.ts';
import type { Api, Target } from './feed.ts';
import type { Asked } from './unreviewed.ts';

const MARK = '<!-- pulls: judged -->';
const MAX_SENT = 2;
const LEFT_FOR_AGENT = 'needs-agent';

const answer = z.object({ pass: z.boolean(), problem: z.string() });
export type Answered = z.infer<typeof answer>;
export const answerSchema = z.toJSONSchema(answer, { target: 'draft-7' });
const run = z.object({ is_error: z.boolean(), structured_output: answer });
const pull = z.object({ title: z.string(), body: z.string().nullish(), head: z.object({ sha: z.string() }), base: z.object({ ref: z.string() }) });
const comments = z.array(z.object({ body: z.string() }));

export function readAnswer(stdout: string): Answered | null {
  try {
    const result = run.safeParse(JSON.parse(stdout)).data;
    return result && !result.is_error ? result.structured_output : null;
  } catch {
    return null;
  }
}

export async function describe(api: Api, { repo, number, sha }: Pick<Asked, 'repo' | 'number' | 'sha'>): Promise<{ text: string; base: string; description: string }> {
  const { title, body, head, base } = pull.parse((await api(repo, `/pulls/${number}`)).data);
  if (head.sha !== sha) throw new Error('It got new commits. The next run asks again.');
  return { text: `# ${title}\n\n${body ?? ''}`, base: base.ref, description: digest(body) };
}

const plain = (text: string): string => text.replace(/sk-ant-[\w-]+/g, '…').replaceAll('<', '&lt;').replaceAll('@', '@\u200B');

export async function tell(api: Api, { repo, number }: Target, problem: string): Promise<string> {
  const earlier = comments.parse((await api(repo, `/issues/${number}/comments?per_page=100`)).data).filter(({ body }) => body.includes(MARK)).length;
  const reason = plain(problem);
  await api(repo, `/issues/${number}/comments`, { method: 'POST', body: JSON.stringify({ body: `${MARK}\nA fresh read of this change found a problem, so it doesn't merge yet:\n\n${reason}` }) });
  if (earlier < MAX_SENT) return (await sendToFixer(api, { repo, number }, `A fresh read of this PR found a problem. Solve it at the cause, in the change or its description:\n\n${reason}`)).note;
  await api(repo, `/issues/${number}/labels`, { method: 'POST', body: JSON.stringify({ labels: [LEFT_FOR_AGENT] }) });
  return `left for the next quality run, as ${LEFT_FOR_AGENT}`;
}
