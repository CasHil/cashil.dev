import { feed, github, mergeUnreviewed } from './lib/feed.ts';
import { autofix } from './lib/autofix.ts';
import { kvStore } from './lib/kv.ts';
import { readNumbers, track } from './lib/metrics.ts';
import { publish } from './lib/report.ts';
import { OLD_STORE, STORE, seed } from './lib/seed.ts';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEW_GITHUB_TOKEN: githubToken } = process.env;
const kv = await kvStore({ account, token, title: STORE, create: true });
console.log(await seed(kv, () => kvStore({ account, token, title: OLD_STORE })));
const api = github(githubToken);
const cards = await feed(api);
for (const line of await autofix({ api, store: kv, token: githubToken ?? '' }, cards)) console.log(line);
for (const outcome of await mergeUnreviewed(api, cards)) console.log(outcome.message);
console.log(await track(api, kv, cards));
const found = await readNumbers(kv);
if (found) console.log(await publish(api, found));
