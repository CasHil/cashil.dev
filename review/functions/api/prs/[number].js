import { github, merge, sendBack } from '../../../lib/feed.ts';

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
