import { gate } from '../lib/gate.js';

export async function onRequest({ request, env, next }) {
  return (await gate(request, env)) ?? next();
}
