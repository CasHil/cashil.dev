import { z } from 'zod';

const PROJECT = 'cashil-review';
const HOST = 'review.cashil.dev';
const ZONE = 'cashil.dev';
const STORE = 'cashil-review-push';
const JOBS_STORE = 'cashil-pull-jobs';
const LOGINS = [HOST, `${HOST}/pwa`];
const PER_PAGE = 25;

export type Cloudflare = (method: 'GET' | 'DELETE', path: string) => Promise<{ status: number; result: unknown }>;

interface Part {
  what: string;
  path: string;
}

const named = z.array(z.object({ name: z.string() }));
const zones = z.array(z.object({ id: z.string(), name: z.string() }));
const records = z.array(z.object({ id: z.string(), type: z.string(), name: z.string(), content: z.string() }));
const stores = z.array(z.object({ id: z.string(), title: z.string() }));
const apps = z.array(z.object({ id: z.string(), name: z.string(), domain: z.string().optional() }));
const deployments = z.array(z.object({ id: z.string() }));

async function read<T>(cf: Cloudflare, path: string, shape: z.ZodType<T>): Promise<T> {
  const { status, result } = await cf('GET', path);
  if (status !== 200) throw new Error(`Cloudflare answered ${status} to ${path}`);
  return shape.parse(result);
}

async function siteParts(cf: Cloudflare, account: string): Promise<Part[]> {
  const project = `/accounts/${account}/pages/projects/${PROJECT}`;
  if ((await cf('GET', project)).status === 404) return [];
  const names = (await read(cf, `${project}/domains`, named)).map(({ name }) => name);
  if (names.some((name) => name !== HOST)) throw new Error(`${PROJECT} also serves ${names.join(', ')}: look before deleting.`);
  return [...names.map((name) => ({ what: `domain ${name} of ${PROJECT}`, path: `${project}/domains/${name}` })), { what: `Pages project ${PROJECT}`, path: project }];
}

async function dnsParts(cf: Cloudflare): Promise<Part[]> {
  const zone = (await read(cf, `/zones?name=${ZONE}`, zones)).find(({ name }) => name === ZONE);
  if (!zone) throw new Error(`The token can't see ${ZONE}.`);
  const found = await read(cf, `/zones/${zone.id}/dns_records?name=${HOST}`, records);
  return found
    .filter(({ name, content }) => name === HOST && content === `${PROJECT}.pages.dev`)
    .map(({ id, type, name, content }) => ({ what: `DNS record ${type} ${name} to ${content}`, path: `/zones/${zone.id}/dns_records/${id}` }));
}

async function storeParts(cf: Cloudflare, account: string): Promise<Part[]> {
  const base = `/accounts/${account}/storage/kv/namespaces`;
  const found = await read(cf, `${base}?per_page=100`, stores);
  const jobs = found.find(({ title }) => title === JOBS_STORE);
  const keys = jobs ? await read(cf, `${base}/${jobs.id}/keys?prefix=metrics`, named) : [];
  if (!keys.some(({ name }) => name === 'metrics')) throw new Error(`${JOBS_STORE} has no numbers yet: let the Pull jobs workflow run first.`);
  return found.filter(({ title }) => title === STORE).map(({ id, title }) => ({ what: `storage ${title}`, path: `${base}/${id}` }));
}

async function loginParts(cf: Cloudflare, account: string): Promise<Part[]> {
  const base = `/accounts/${account}/access/apps`;
  const found = await read(cf, `${base}?per_page=100`, apps);
  return found.filter(({ domain }) => LOGINS.includes(domain ?? '')).map(({ id, name, domain }) => ({ what: `login "${name}" on ${domain}`, path: `${base}/${id}` }));
}

async function parts(cf: Cloudflare, account: string): Promise<Part[]> {
  return [...(await storeParts(cf, account)), ...(await dnsParts(cf)), ...(await siteParts(cf, account)), ...(await loginParts(cf, account))];
}

async function deploymentsOf(cf: Cloudflare, project: string): Promise<string[]> {
  const ids: string[] = [];
  for (let page = 1; ; page += 1) {
    const listed = await read(cf, `${project}/deployments?per_page=${PER_PAGE}&page=${page}`, deployments);
    ids.push(...listed.map(({ id }) => id));
    if (listed.length < PER_PAGE) return ids;
  }
}

export async function retire(cf: Cloudflare, account: string, really: boolean): Promise<string[]> {
  const found = await parts(cf, account);
  if (!really) return found.map(({ what }) => `Would delete: ${what}`);
  const done: string[] = [];
  for (const { what, path } of found) {
    if (path.endsWith(`/projects/${PROJECT}`)) for (const id of await deploymentsOf(cf, path)) await cf('DELETE', `${path}/deployments/${id}?force=true`);
    const { status } = await cf('DELETE', path);
    if (status !== 200) throw new Error([...done, `Cloudflare answered ${status}, not deleted: ${what}`].join('\n'));
    done.push(`Deleted: ${what}`);
  }
  return done;
}

if (import.meta.main) {
  const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account } = process.env;
  if (!token || !account) throw new Error('Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.');
  const body = z.object({ result: z.unknown() });

  const cloudflare: Cloudflare = async (method, path) => {
    const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, { method, headers: { authorization: `Bearer ${token}` } });
    return { status: response.status, result: body.safeParse(await response.json().catch(() => null)).data?.result };
  };

  for (const line of await retire(cloudflare, account, process.argv.includes('--delete'))) console.log(line);
}
