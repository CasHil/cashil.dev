import { z } from 'zod';

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export interface Store {
  get: (key: string) => Promise<string | null>;
  put: (key: string, body: string) => Promise<void>;
  save?: () => Promise<void>;
}

export const flush = async (store: Store): Promise<void> => store.save?.();

const API = 'https://api.cloudflare.com/client/v4/accounts';
const STORE = 'cashil-pull-jobs';
const TOO_MANY = 429;
const USED_UP = 'The free plan saves 1,000 values a day and counts again from midnight UTC: https://developers.cloudflare.com/kv/platform/limits/';

const namespaces = z.object({ result: z.array(z.object({ title: z.string(), id: z.string() })) });
const created = z.object({ result: z.object({ id: z.string() }) });

async function checked(response: Response, what: string): Promise<Response> {
  if (response.status === TOO_MANY) throw new Error(`Workers KV ${what}: 429. ${USED_UP}`);
  if (!response.ok) throw new Error(`Workers KV ${what}: ${response.status}. The token needs Account · Workers KV Storage · Edit.`);
  return response;
}

export interface Account {
  account: string | undefined;
  token: string | undefined;
}

async function namespaceId({ account, token }: Account, fetcher: Fetcher): Promise<string> {
  const headers = { authorization: `Bearer ${token}` };
  const base = `${API}/${account}/storage/kv/namespaces`;
  const listed = namespaces.parse(await (await checked(await fetcher(`${base}?per_page=100`, { headers }), 'list')).json());
  const found = listed.result.find((n) => n.title === STORE)?.id;
  if (found) return found;
  const init = { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ title: STORE }) };
  return created.parse(await (await checked(await fetcher(base, init), 'create')).json()).result.id;
}

export async function kvStore(options: Account, fetcher: Fetcher = fetch): Promise<Store> {
  const id = await namespaceId(options, fetcher);
  const headers = { authorization: `Bearer ${options.token}` };
  const base = `${API}/${options.account}/storage/kv/namespaces/${id}`;
  const value = (key: string): string => `${base}/values/${encodeURIComponent(key)}`;
  const known = new Map<string, string>();
  const get = async (key: string): Promise<string | null> => {
    const response = await fetcher(value(key), { headers });
    if (response.status === 404) return null;
    const text = await (await checked(response, `get ${key}`)).text();
    known.set(key, text);
    return text;
  };
  const put = async (key: string, body: string): Promise<void> => {
    if (known.get(key) === body) return;
    await checked(await fetcher(value(key), { method: 'PUT', headers, body }), `put ${key}`);
    known.set(key, body);
  };
  return { get, put };
}
