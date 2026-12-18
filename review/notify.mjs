import { feed, github } from './lib/feed.js';
import { kvStore } from './lib/kv.js';
import { announce, vapidHeaders } from './lib/push.js';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEW_GITHUB_TOKEN: githubToken } = process.env;
const kv = await kvStore({ account, token });
const keys = { publicKey: await kv.get('vapid:public'), privateJwk: JSON.parse(await kv.get('vapid:private')) };
const send = async (endpoint) => (await fetch(endpoint, { method: 'POST', headers: await vapidHeaders(endpoint, keys) })).status;
const result = await announce({ cards: await feed(github(githubToken)), kv, send });
console.log(`${result.fresh} newly ready PRs, ${result.sent} notifications sent${result.retry ? ', will retry' : ''}.`);
