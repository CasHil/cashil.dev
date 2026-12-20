import { emailList } from './lib/access.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { kvStore, withPushBinding } from './lib/kv.ts';
import { newVapidKeys } from './lib/push.ts';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEWER_EMAILS: emails = '' } = process.env;
const PROJECT = 'cashil-review';
const HOST = 'review.cashil.dev';
const ZONE = 'cashil.dev';
const API = 'https://api.cloudflare.com/client/v4';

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

async function pushStore() {
  const kv = await kvStore({ account, token, create: true });
  if (!(await kv.get('vapid:public'))) {
    const keys = await newVapidKeys();
    await kv.put('vapid:private', JSON.stringify(keys.privateJwk));
    await kv.put('vapid:public', keys.publicKey);
  }
  const config = new URL('./wrangler.json', import.meta.url);
  writeFileSync(config, `${JSON.stringify(withPushBinding(JSON.parse(readFileSync(config, 'utf8')), kv.id), null, 2)}\n`);
  return kv.id;
}

if (!token || !account || emailList(emails).length === 0) throw new Error('Needs CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and REVIEWER_EMAILS.');
await project();
await domain();
const aud = await access();
const kv = await pushStore();
process.stdout.write(`${aud} ${kv}`);
