import { certsUrl, emailList, parseCerts, reviewer } from './access.ts';

const PUBLIC = '/pwa/';

export interface AccessEnv {
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  REVIEWER_EMAILS?: string;
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

function refuse(text: string, status: number): Response {
  return new Response(text, { status });
}

export async function gate(request: Request, env: AccessEnv, fetcher: Fetcher = fetch): Promise<Response | null> {
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname.startsWith(PUBLIC)) return null;
  const team = env.ACCESS_TEAM;
  const emails = emailList(env.REVIEWER_EMAILS);
  if (!team || !env.ACCESS_AUD || emails.length === 0) return refuse('Not set up yet.', 503);
  const sameSite = request.method === 'GET' || request.headers.get('origin') === url.origin;
  if (!sameSite) return refuse('Cross-site request refused.', 403);
  const certs = parseCerts(await (await fetcher(certsUrl(team))).json());
  const token = request.headers.get('cf-access-jwt-assertion');
  const email = await reviewer(token, { team, aud: env.ACCESS_AUD, emails, certs });
  return email ? null : refuse('Only Casper can review here.', 403);
}
