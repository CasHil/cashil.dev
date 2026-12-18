import { github, merge, sendBack } from '../../../lib/feed.js';

export async function onRequestPost({ request, env, params }) {
  const number = Number(params.number);
  const { action, sha, reason } = await request.json();
  const api = github(env.GITHUB_TOKEN);
  const result = action === 'merge' ? await merge(api, number, String(sha)) : await sendBack(api, number, String(reason ?? ''));
  return Response.json(result, { status: result.ok ? 200 : 409 });
}
