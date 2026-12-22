import { z } from 'zod';

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export interface Store {
  get: (key: string) => Promise<string | null>;
  put: (key: string, body: string) => Promise<void>;
  delete: (key: string) => Promise<void>;
  list: (prefix: string) => Promise<{ key: string; value: string | null }[]>;
}

const API = 'https://api.cloudflare.com/client/v4/accounts';
const PUSH_STORE = 'cashil-review-push';

const namespaces = z.object({ result: z.array(z.object({ title: z.string(), id: z.string() })) });
const created = z.object({ result: z.object({ id: z.string() }) });
const keyList = z.object({ result: z.array(z.object({ name: z.string() })) });

export function withPushBinding<T extends object>(config: T, id: string): T & { kv_namespaces: { binding: string; id: string }[] } {
  return { ...config, kv_namespaces: [{ binding: 'PUSH', id }] };
}

async function checked(response: Response, what: string): Promise<Response> {
  if (!response.ok) throw new Error(`Workers KV ${what}: ${response.status}. The token needs Account · Workers KV Storage · Edit.`);
  return response;
}

interface Account {
  account: string | undefined;
  token: string | undefined;
  title?: string;
  create?: boolean;
}

async function namespaceId({ account, token, title = PUSH_STORE, create = false }: Account, fetcher: Fetcher): Promise<string> {
  const headers = { authorization: `Bearer ${token}` };
  const base = `${API}/${account}/storage/kv/namespaces`;
  const listed = namespaces.parse(await (await checked(await fetcher(`${base}?per_page=100`, { headers }), 'list')).json());
  const found = listed.result.find((n) => n.title === title)?.id;
  if (found) return found;
  if (!create) throw new Error(`No ${title} namespace yet: run the Review site workflow first.`);
  const init = { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ title }) };
  return created.parse(await (await checked(await fetcher(base, init), 'create')).json()).result.id;
}

export async function kvStore(options: Account, fetcher: Fetcher = fetch): Promise<Store & { id: string }> {
  const id = await namespaceId(options, fetcher);
  const headers = { authorization: `Bearer ${options.token}` };
  const base = `${API}/${options.account}/storage/kv/namespaces/${id}`;
  const value = (key: string): string => `${base}/values/${encodeURIComponent(key)}`;
  const get = async (key: string): Promise<string | null> => {
    const response = await fetcher(value(key), { headers });
    if (response.status === 404) return null;
    return (await checked(response, `get ${key}`)).text();
  };
  return {
    id,
    get,
    put: async (key, body) => { await checked(await fetcher(value(key), { method: 'PUT', headers, body }), `put ${key}`); },
    delete: async (key) => { await checked(await fetcher(value(key), { method: 'DELETE', headers }), `delete ${key}`); },
    list: async (prefix) => {
      const keys = keyList.parse(await (await checked(await fetcher(`${base}/keys?prefix=${encodeURIComponent(prefix)}`, { headers }), 'keys')).json());
      return Promise.all(keys.result.map(async ({ name }) => ({ key: name, value: await get(name) })));
    },
  };
}
