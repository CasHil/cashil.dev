import { feed, github } from './lib/feed.js';
import { announce, vapidHeaders } from './lib/push.js';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEW_GITHUB_TOKEN: githubToken } = process.env;
const API = `https://api.cloudflare.com/client/v4/accounts/${account}/storage/kv/namespaces`;
const auth = { authorization: `Bearer ${token}` };

async function namespace() {
  const listed = await (await fetch(`${API}?per_page=100`, { headers: auth })).json();
  const found = listed.result?.find((n) => n.title === 'cashil-review-push');
  if (!found) throw new Error('No cashil-review-push namespace yet: run the Review site workflow first.');
  return `${API}/${found.id}`;
}

function store(base) {
  const value = (key) => `${base}/values/${encodeURIComponent(key)}`;
  const get = async (key) => {
    const response = await fetch(value(key), { headers: auth });
    return response.ok ? response.text() : null;
  };
  return {
    get,
    put: (key, body) => fetch(value(key), { method: 'PUT', headers: auth, body }),
    delete: (key) => fetch(value(key), { method: 'DELETE', headers: auth }),
    list: async (prefix) => {
      const { result = [] } = await (await fetch(`${base}/keys?prefix=${prefix}`, { headers: auth })).json();
      return Promise.all(result.map(async ({ name }) => ({ key: name, value: await get(name) })));
    },
  };
}

const kv = store(await namespace());
const keys = { publicKey: await kv.get('vapid:public'), privateJwk: JSON.parse(await kv.get('vapid:private')) };
const send = async (endpoint) => (await fetch(endpoint, { method: 'POST', headers: await vapidHeaders(endpoint, keys) })).status;
const result = await announce({ cards: await feed(github(githubToken)), kv, send });
console.log(`${result.fresh} newly ready PRs, ${result.sent} notifications sent.`);
