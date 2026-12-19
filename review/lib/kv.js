const API = 'https://api.cloudflare.com/client/v4/accounts';
const PUSH_STORE = 'cashil-review-push';

export function withPushBinding(config, id) {
  return { ...config, kv_namespaces: [{ binding: 'PUSH', id }] };
}

async function checked(response, what) {
  if (!response.ok) throw new Error(`Workers KV ${what}: ${response.status}. The token needs Account · Workers KV Storage · Edit.`);
  return response;
}

export async function kvStore({ account, token, title = PUSH_STORE, create = false }, fetcher = fetch) {
  const headers = { authorization: `Bearer ${token}` };
  const base = `${API}/${account}/storage/kv/namespaces`;
  const listed = await (await checked(await fetcher(`${base}?per_page=100`, { headers }), 'list')).json();
  let id = listed.result.find((n) => n.title === title)?.id;
  if (!id && create) {
    const made = await checked(await fetcher(base, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ title }) }), 'create');
    id = (await made.json()).result.id;
  }
  if (!id) throw new Error(`No ${title} namespace yet: run the Review site workflow first.`);
  const value = (key) => `${base}/${id}/values/${encodeURIComponent(key)}`;
  const get = async (key) => {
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
      const keys = await (await checked(await fetcher(`${base}/${id}/keys?prefix=${encodeURIComponent(prefix)}`, { headers }), 'keys')).json();
      return Promise.all(keys.result.map(async ({ name }) => ({ key: name, value: await get(name) })));
    },
  };
}
