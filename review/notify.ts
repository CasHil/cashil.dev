import { feed, github, mergeUnreviewed } from './lib/feed.ts';
import { kvStore } from './lib/kv.ts';
import { announce, loadVapidKeys, vapidHeaders } from './lib/push.ts';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEW_GITHUB_TOKEN: githubToken } = process.env;
const kv = await kvStore({ account, token });
const keys = await loadVapidKeys(kv);
const send = async (endpoint: string): Promise<number> => (await fetch(endpoint, { method: 'POST', headers: await vapidHeaders(endpoint, keys) })).status;
const api = github(githubToken);
const cards = await feed(api);
const merged = await mergeUnreviewed(api, cards);
for (const outcome of merged) console.log(outcome.message);
const result = await announce({ cards: cards.filter((c) => c.audience !== 'auto'), kv, send });
console.log(`${result.fresh} newly ready PRs, ${result.sent} notifications sent${result.retry ? ', will retry' : ''}.`);
