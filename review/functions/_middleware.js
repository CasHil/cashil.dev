import { certsUrl, reviewer } from '../lib/access.js';

export async function onRequest({ request, env, next }) {
  const team = env.ACCESS_TEAM;
  if (!team || !env.ACCESS_AUD || !env.REVIEWER_EMAIL) return new Response('Not set up yet.', { status: 503 });
  const url = new URL(request.url);
  const sameSite = request.method === 'GET' || request.headers.get('origin') === url.origin;
  if (!sameSite) return new Response('Cross-site request refused.', { status: 403 });
  const certs = await (await fetch(certsUrl(team))).json();
  const token = request.headers.get('cf-access-jwt-assertion');
  const email = await reviewer(token, { team, aud: env.ACCESS_AUD, email: env.REVIEWER_EMAIL, certs });
  return email ? next() : new Response('Only Casper can review here.', { status: 403 });
}
