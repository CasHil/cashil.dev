import { gate } from '../lib/gate.ts';

export async function onRequest({ request, env, next }) {
  return (await gate(request, env)) ?? next();
}
