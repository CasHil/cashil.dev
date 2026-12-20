import { feed, github } from '../../lib/feed.ts';
import type { Context } from '../../lib/pages.ts';

export async function onRequestGet({ env }: Context): Promise<Response> {
  return Response.json(await feed(github(env.GITHUB_TOKEN)));
}
