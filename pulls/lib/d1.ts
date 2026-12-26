import { z } from 'zod';
import type { Account, Fetcher, Store } from './kv.ts';

const API = 'https://api.cloudflare.com/client/v4/accounts';
const DATABASE = 'cashil-pull-jobs';
const ROW_HOLDS = 500_000;
const REFUSED = new Set([401, 403]);

const CREATE = 'CREATE TABLE IF NOT EXISTS notes (key TEXT NOT NULL, part INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY (key, part)) WITHOUT ROWID';
const READ = 'SELECT text FROM notes WHERE key = ? ORDER BY part';
const WRITE = 'INSERT INTO notes (key, part, text) VALUES (?, ?, ?) ON CONFLICT (key, part) DO UPDATE SET text = excluded.text';
const SHORTEN = 'DELETE FROM notes WHERE key = ? AND part >= ?';

const failed = z.object({ errors: z.array(z.object({ message: z.string() })) });
const databases = z.object({ result: z.array(z.object({ name: z.string(), uuid: z.string() })) });
const created = z.object({ result: z.object({ uuid: z.string() }) });
const answered = z.object({ success: z.literal(true), result: z.array(z.object({ success: z.literal(true), results: z.array(z.unknown()) })) });
const rows = z.array(z.object({ text: z.string() }));

interface Query {
  sql: string;
  params: string[];
}

export type Ask = (queries: Query[]) => Promise<unknown[][]>;

async function dataOf(response: Response, what: string): Promise<unknown> {
  const data: unknown = await response.json().catch(() => null);
  if (response.ok) return data;
  const said = failed.safeParse(data).data?.errors.map(({ message }) => message).join(' ') ?? '';
  throw new Error(`D1 ${what}: ${response.status} ${said}`.trim());
}

type Call = (path: string, body?: unknown) => Promise<Response>;

async function databaseId(call: Call): Promise<string | null> {
  const listed = await call(`?name=${DATABASE}`);
  if (REFUSED.has(listed.status)) return null;
  const found = databases.parse(await dataOf(listed, 'list')).result.find(({ name }) => name === DATABASE);
  if (found) return found.uuid;
  const made = await call('', { name: DATABASE });
  return REFUSED.has(made.status) ? null : created.parse(await dataOf(made, 'create')).result.uuid;
}

export async function openDatabase({ account, token }: Account, fetcher: Fetcher = fetch): Promise<Ask | null> {
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const call: Call = async (path, body) => fetcher(`${API}/${account}/d1/database${path}`, body === undefined ? { headers } : { method: 'POST', headers, body: JSON.stringify(body) });
  const id = await databaseId(call);
  if (id === null) return null;
  const ask: Ask = async (queries) => answered.parse(await dataOf(await call(`/${id}/query`, { batch: queries }), 'query')).result.map(({ results }) => results);
  await ask([{ sql: CREATE, params: [] }]);
  return ask;
}

function partsOf(text: string): string[] {
  const parts: string[] = [];
  let from = 0;
  do {
    const cutsPair = text.charCodeAt(from + ROW_HOLDS - 1) >> 10 === 0xd8_00 >> 10;
    const to = from + ROW_HOLDS - (cutsPair ? 1 : 0);
    parts.push(text.slice(from, to));
    from = to;
  } while (from < text.length);
  return parts;
}

export function d1Store(ask: Ask, older: Pick<Store, 'get'>): Store {
  const known = new Map<string, string>();
  return {
    get: async (key) => {
      const parts = rows.parse((await ask([{ sql: READ, params: [key] }]))[0]);
      if (parts.length === 0) return older.get(key);
      const text = parts.map((row) => row.text).join('');
      known.set(key, text);
      return text;
    },
    put: async (key, text) => {
      if (known.get(key) === text) return;
      const parts = partsOf(text);
      await ask([...parts.map((part, i) => ({ sql: WRITE, params: [key, String(i), part] })), { sql: SHORTEN, params: [key, String(parts.length)] }]);
      known.set(key, text);
    },
  };
}
