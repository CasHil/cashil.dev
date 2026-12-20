import { gate } from '../lib/gate.ts';
import type { Context } from '../lib/pages.ts';

export async function onRequest({ request, env, next }: Context): Promise<Response> {
  return (await gate(request, env)) ?? next();
}
