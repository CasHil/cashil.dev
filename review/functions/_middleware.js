import { certsUrl, emailList, reviewer } from '../lib/access.js';

const PUBLIC = '/pwa/';

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname.startsWith(PUBLIC)) return next();
  const team = env.ACCESS_TEAM;
  const emails = emailList(env.REVIEWER_EMAILS);
  if (!team || !env.ACCESS_AUD || emails.length === 0) return new Response('Not set up yet.', { status: 503 });
  const sameSite = request.method === 'GET' || request.headers.get('origin') === url.origin;
  if (!sameSite) return new Response('Cross-site request refused.', { status: 403 });
  const certs = await (await fetch(certsUrl(team))).json();
  const token = request.headers.get('cf-access-jwt-assertion');
  const email = await reviewer(token, { team, aud: env.ACCESS_AUD, emails, certs });
  return email ? next() : new Response('Only Casper can review here.', { status: 403 });
}
