import { certsUrl, emailList, reviewer } from './access.js';

const PUBLIC = '/pwa/';

function refuse(text, status) {
  return new Response(text, { status });
}

export async function gate(request, env, fetcher = fetch) {
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname.startsWith(PUBLIC)) return null;
  const team = env.ACCESS_TEAM;
  const emails = emailList(env.REVIEWER_EMAILS);
  if (!team || !env.ACCESS_AUD || emails.length === 0) return refuse('Not set up yet.', 503);
  const sameSite = request.method === 'GET' || request.headers.get('origin') === url.origin;
  if (!sameSite) return refuse('Cross-site request refused.', 403);
  const certs = await (await fetcher(certsUrl(team))).json();
  const token = request.headers.get('cf-access-jwt-assertion');
  const email = await reviewer(token, { team, aud: env.ACCESS_AUD, emails, certs });
  return email ? null : refuse('Only Casper can review here.', 403);
}
