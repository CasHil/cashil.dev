import { emailList } from './lib/access.js';
import { newVapidKeys } from './lib/push.js';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEWER_EMAILS: emails = '' } = process.env;
const PROJECT = 'cashil-review';
const HOST = 'review.cashil.dev';
const ZONE = 'cashil.dev';
const API = 'https://api.cloudflare.com/client/v4';
const KV = 'cashil-review-push';

async function cf(path, method = 'GET', body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const data = await response.json();
  if (!data.success && method !== 'GET') throw new Error(`${method} ${path}: ${JSON.stringify(data.errors)}`);
  return data;
}

async function project() {
  const found = await cf(`/accounts/${account}/pages/projects/${PROJECT}`);
  if (!found.success) await cf(`/accounts/${account}/pages/projects`, 'POST', { name: PROJECT, production_branch: 'main' });
}

async function domain() {
  const { result = [] } = await cf(`/accounts/${account}/pages/projects/${PROJECT}/domains`);
  if (!result.some((d) => d.name === HOST)) await cf(`/accounts/${account}/pages/projects/${PROJECT}/domains`, 'POST', { name: HOST });
  const zone = (await cf(`/zones?name=${ZONE}`)).result?.[0]?.id;
  if (!zone) throw new Error(`The token can't see the ${ZONE} zone: give it Zone · DNS · Edit on ${ZONE}.`);
  const records = (await cf(`/zones/${zone}/dns_records?name=${HOST}`)).result ?? [];
  const cname = { type: 'CNAME', name: HOST, content: `${PROJECT}.pages.dev`, proxied: true };
  if (records.length === 0) await cf(`/zones/${zone}/dns_records`, 'POST', cname);
}

async function access() {
  const policy = { name: 'Only Casper', decision: 'allow', include: emailList(emails).map((email) => ({ email: { email } })) };
  const app = {
    name: 'PR review',
    type: 'self_hosted',
    domain: HOST,
    self_hosted_domains: [HOST, `${PROJECT}.pages.dev`, `*.${PROJECT}.pages.dev`],
    session_duration: '720h',
    app_launcher_visible: false,
    policies: [policy],
  };
  const { result = [] } = await cf(`/accounts/${account}/access/apps`);
  const existing = result.find((a) => a.domain === HOST);
  const path = existing ? `/accounts/${account}/access/apps/${existing.id}` : `/accounts/${account}/access/apps`;
  const saved = await cf(path, existing ? 'PUT' : 'POST', app);
  await publicAssets(result);
  return saved.result.aud;
}

async function publicAssets(apps) {
  const icons = `${HOST}/pwa`;
  const app = {
    name: 'PR review app icons',
    type: 'self_hosted',
    domain: icons,
    app_launcher_visible: false,
    policies: [{ name: 'Anyone', decision: 'bypass', include: [{ everyone: {} }] }],
  };
  const existing = apps.find((a) => a.domain === icons);
  const path = existing ? `/accounts/${account}/access/apps/${existing.id}` : `/accounts/${account}/access/apps`;
  await cf(path, existing ? 'PUT' : 'POST', app);
}

async function kvValue(namespace, key, value) {
  const url = `${API}/accounts/${account}/storage/kv/namespaces/${namespace}/values/${encodeURIComponent(key)}`;
  const headers = { authorization: `Bearer ${token}` };
  if (value === undefined) {
    const response = await fetch(url, { headers });
    return response.ok ? response.text() : null;
  }
  const saved = await fetch(url, { method: 'PUT', headers, body: value });
  if (!saved.ok) throw new Error(`KV write ${key}: ${saved.status}`);
  return value;
}

async function pushStore() {
  const listed = await cf(`/accounts/${account}/storage/kv/namespaces?per_page=100`);
  if (!listed.success) throw new Error('The token can\'t use Workers KV: give it Account · Workers KV Storage · Edit.');
  const found = listed.result.find((n) => n.title === KV);
  const id = found?.id ?? (await cf(`/accounts/${account}/storage/kv/namespaces`, 'POST', { title: KV })).result.id;
  if (!(await kvValue(id, 'vapid:public'))) {
    const keys = await newVapidKeys();
    await kvValue(id, 'vapid:private', JSON.stringify(keys.privateJwk));
    await kvValue(id, 'vapid:public', keys.publicKey);
  }
  const binding = { kv_namespaces: { PUSH: { namespace_id: id } } };
  await cf(`/accounts/${account}/pages/projects/${PROJECT}`, 'PATCH', { deployment_configs: { production: binding, preview: binding } });
  return id;
}

if (!token || !account || emailList(emails).length === 0) throw new Error('Needs CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and REVIEWER_EMAILS.');
await project();
await domain();
const aud = await access();
const kv = await pushStore();
process.stdout.write(`${aud} ${kv}`);
