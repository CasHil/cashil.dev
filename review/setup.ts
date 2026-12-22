import { readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { emailList } from './lib/access.ts';
import { kvStore, withPushBinding } from '../pulls/lib/kv.ts';
import { newVapidKeys } from './lib/push.ts';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEWER_EMAILS: emails = '' } = process.env;
const PROJECT = 'cashil-review';
const HOST = 'review.cashil.dev';
const ZONE = 'cashil.dev';
const API = 'https://api.cloudflare.com/client/v4';

const answer = z.object({ success: z.boolean(), errors: z.unknown(), result: z.unknown() });
const named = z.array(z.object({ name: z.string() }));
const zones = z.array(z.object({ id: z.string() }));
const apps = z.array(z.object({ id: z.string(), domain: z.string() }));
type App = z.infer<typeof apps>[number];
const saved = z.object({ aud: z.string() });
const wrangler = z.looseObject({});

type Method = 'GET' | 'POST' | 'PUT';

async function cf(path: string, method: Method = 'GET', body?: object): Promise<z.infer<typeof answer>> {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : null,
  });
  const data = answer.parse(await response.json());
  if (!data.success && method !== 'GET') throw new Error(`${method} ${path}: ${JSON.stringify(data.errors)}`);
  return data;
}

async function project(): Promise<void> {
  const found = await cf(`/accounts/${account}/pages/projects/${PROJECT}`);
  if (!found.success) await cf(`/accounts/${account}/pages/projects`, 'POST', { name: PROJECT, production_branch: 'main' });
}

async function domain(): Promise<void> {
  const result = named.catch([]).parse((await cf(`/accounts/${account}/pages/projects/${PROJECT}/domains`)).result);
  if (!result.some((d) => d.name === HOST)) await cf(`/accounts/${account}/pages/projects/${PROJECT}/domains`, 'POST', { name: HOST });
  const zone = zones.catch([]).parse((await cf(`/zones?name=${ZONE}`)).result)[0]?.id;
  if (!zone) throw new Error(`The token can't see the ${ZONE} zone: give it Zone · DNS · Edit on ${ZONE}.`);
  const records = z.array(z.unknown()).catch([]).parse((await cf(`/zones/${zone}/dns_records?name=${HOST}`)).result);
  const cname = { type: 'CNAME', name: HOST, content: `${PROJECT}.pages.dev`, proxied: true };
  if (records.length === 0) await cf(`/zones/${zone}/dns_records`, 'POST', cname);
}

async function access(): Promise<string> {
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
  const result = apps.catch([]).parse((await cf(`/accounts/${account}/access/apps`)).result);
  const existing = result.find((a) => a.domain === HOST);
  const path = existing ? `/accounts/${account}/access/apps/${existing.id}` : `/accounts/${account}/access/apps`;
  const made = await cf(path, existing ? 'PUT' : 'POST', app);
  await publicAssets(result);
  return saved.parse(made.result).aud;
}

async function publicAssets(existingApps: App[]): Promise<void> {
  const icons = `${HOST}/pwa`;
  const app = {
    name: 'PR review app icons',
    type: 'self_hosted',
    domain: icons,
    app_launcher_visible: false,
    policies: [{ name: 'Anyone', decision: 'bypass', include: [{ everyone: {} }] }],
  };
  const existing = existingApps.find((a) => a.domain === icons);
  const path = existing ? `/accounts/${account}/access/apps/${existing.id}` : `/accounts/${account}/access/apps`;
  await cf(path, existing ? 'PUT' : 'POST', app);
}

async function pushStore(): Promise<string> {
  const kv = await kvStore({ account, token, create: true });
  if (!(await kv.get('vapid:public'))) {
    const keys = await newVapidKeys();
    await kv.put('vapid:private', JSON.stringify(keys.privateJwk));
    await kv.put('vapid:public', keys.publicKey);
  }
  const config = new URL('./wrangler.json', import.meta.url);
  writeFileSync(config, `${JSON.stringify(withPushBinding(wrangler.parse(JSON.parse(readFileSync(config, 'utf8'))), kv.id), null, 2)}\n`);
  return kv.id;
}

if (!token || !account || emailList(emails).length === 0) throw new Error('Needs CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and REVIEWER_EMAILS.');
await project();
await domain();
const aud = await access();
const kv = await pushStore();
process.stdout.write(`${aud} ${kv}`);
