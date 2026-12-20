import { feed, github } from './lib/feed.ts';
import { kvStore } from './lib/kv.ts';
import { announce, vapidHeaders } from './lib/push.ts';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEW_GITHUB_TOKEN: githubToken } = process.env;
const kv = await kvStore({ account, token });
const keys = { publicKey: await kv.get('vapid:public'), privateJwk: JSON.parse(await kv.get('vapid:private')) };
const send = async (endpoint) => (await fetch(endpoint, { method: 'POST', headers: await vapidHeaders(endpoint, keys) })).status;
const result = await announce({ cards: await feed(github(githubToken)), kv, send });
console.log(`${result.fresh} newly ready PRs, ${result.sent} notifications sent${result.retry ? ', will retry' : ''}.`);
