import { readNumbers } from '../../../pulls/lib/metrics.ts';
import type { Context } from '../../lib/pages.ts';

export async function onRequestGet({ env }: Context): Promise<Response> {
  const found = await readNumbers(env.PUSH);
  return found ? Response.json(found) : Response.json({ message: 'No numbers yet.' }, { status: 503 });
}
