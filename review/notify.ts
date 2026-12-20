import { z } from 'zod';
import { feed, github } from './lib/feed.ts';
import { kvStore } from './lib/kv.ts';
import { announce, vapidHeaders } from './lib/push.ts';

const privateJwk = z.object({ kty: z.string(), crv: z.string(), x: z.string(), y: z.string(), d: z.string() });

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEW_GITHUB_TOKEN: githubToken } = process.env;
const kv = await kvStore({ account, token });
const publicKey = await kv.get('vapid:public');
if (!publicKey) throw new Error('No VAPID keys yet: run the Review site workflow first.');
const keys = { publicKey, privateJwk: privateJwk.parse(JSON.parse((await kv.get('vapid:private')) ?? 'null')) };
const send = async (endpoint: string): Promise<number> => (await fetch(endpoint, { method: 'POST', headers: await vapidHeaders(endpoint, keys) })).status;
const result = await announce({ cards: await feed(github(githubToken)), kv, send });
console.log(`${result.fresh} newly ready PRs, ${result.sent} notifications sent${result.retry ? ', will retry' : ''}.`);
