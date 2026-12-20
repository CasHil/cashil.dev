import { z } from 'zod';
import { cardFor, github, merge, sendBack } from '../../../lib/feed.ts';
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
  return card ? Response.json(card) : Response.json({ message: `No open PR ${repo}#${number}.` }, { status: 404 });
}

export async function onRequestPost({ request, env, params }: Context): Promise<Response> {
  const number = Number(params['number']);
  const parsed = decision.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, message: 'Not a merge or send back.' }, { status: 400 });
  const { action, repo, sha, reason } = parsed.data;
  const api = github(env.GITHUB_TOKEN);
  const target = { repo, number };
  const result = action === 'merge' ? await merge(api, { ...target, sha }) : await sendBack(api, { ...target, reason });
  return Response.json(result, { status: result.ok ? 200 : 409 });
}
