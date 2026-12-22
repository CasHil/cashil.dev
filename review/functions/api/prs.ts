import { github, openPrs } from '../../../pulls/lib/feed.ts';
import type { Context } from '../../lib/pages.ts';

export async function onRequestGet({ env }: Context): Promise<Response> {
  return Response.json(await openPrs(github(env.GITHUB_TOKEN)));
}
