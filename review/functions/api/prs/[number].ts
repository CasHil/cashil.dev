import { z } from 'zod';
import { approvalKey, cardFor, github, merge, sendBack } from '../../../../pulls/lib/feed.ts';
import { beingFixed, fixRecord } from '../../../../pulls/lib/autofix.ts';
import type { Context } from '../../../lib/pages.ts';

const decision = z.object({
  action: z.string().optional(),
  repo: z.string(),
  sha: z.string().default(''),
  reason: z.string().default(''),
});

export async function onRequestGet({ request, env, params }: Context): Promise<Response> {
  const repo = new URL(request.url).searchParams.get('repo') ?? '';
  const number = Number(params['number']);
  const card = await cardFor(github(env.GITHUB_TOKEN), { repo, number });
  if (!card) return Response.json({ message: `No open PR ${repo}#${number}.` }, { status: 404 });
  const approved = (await env.PUSH?.get(approvalKey(card))) === card.sha;
  const fixing = beingFixed(card, await fixRecord(env.PUSH, card));
  return Response.json({ ...card, approved, fixing });
}

export async function onRequestPost({ request, env, params }: Context): Promise<Response> {
  const number = Number(params['number']);
  const parsed = decision.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, message: 'Not a merge or send back.' }, { status: 400 });
  const { action, repo, sha, reason } = parsed.data;
  const api = github(env.GITHUB_TOKEN);
  const target = { repo, number };
  const result = action === 'merge' ? await merge(api, { ...target, sha }, fetch, env.PUSH ?? null) : await sendBack(api, { ...target, reason });
  return Response.json(result, { status: result.ok ? 200 : 409 });
}
