import { cardFor, github, merge, sendBack } from '../../../lib/feed.js';

export async function onRequestGet({ request, env, params }) {
  const repo = new URL(request.url).searchParams.get('repo') ?? '';
  const card = await cardFor(github(env.GITHUB_TOKEN), { repo, number: Number(params.number) });
  return card ? Response.json(card) : Response.json({ message: `No open PR ${repo}#${params.number}.` }, { status: 404 });
}

export async function onRequestPost({ request, env, params }) {
  const number = Number(params.number);
  const { action, repo, sha, reason } = await request.json();
  const api = github(env.GITHUB_TOKEN);
  const target = { repo: String(repo), number };
  const result = action === 'merge'
    ? await merge(api, { ...target, sha: String(sha) })
    : await sendBack(api, { ...target, reason: String(reason ?? '') });
  return Response.json(result, { status: result.ok ? 200 : 409 });
}
