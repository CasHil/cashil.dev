import { github, openPrs } from '../../lib/feed.js';

export async function onRequestGet({ env }) {
  return Response.json(await openPrs(github(env.GITHUB_TOKEN)));
}
