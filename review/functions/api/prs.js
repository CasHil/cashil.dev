import { feed, github } from '../../lib/feed.js';

export async function onRequestGet({ env }) {
  return Response.json(await feed(github(env.GITHUB_TOKEN)));
}
