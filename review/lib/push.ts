import { z } from 'zod';

const SUBJECT = 'mailto:hello@cashil.dev';
const DAY = 24 * 60 * 60;
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' };

export interface VapidKeys {
  publicKey: string;
  privateJwk: JsonWebKey;
}

export interface Store {
  get: (key: string) => Promise<string | null>;
  put: (key: string, body: string) => Promise<void>;
  delete: (key: string) => Promise<void>;
  list: (prefix: string) => Promise<{ key: string; value: string | null }[]>;
}

interface Announced {
  repo: string;
  number: number;
  sha: string;
  state: string;
}

type Send = (endpoint: string) => Promise<number>;

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

const text = (value: unknown): string => b64url(new TextEncoder().encode(JSON.stringify(value)));

export async function newVapidKeys(): Promise<VapidKeys> {
  const pair = await crypto.subtle.generateKey(ECDSA, true, ['sign', 'verify']);
  return {
    publicKey: b64url(await crypto.subtle.exportKey('raw', pair.publicKey)),
    privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey),
  };
}

const privateKey = z.object({ kty: z.string(), crv: z.string(), x: z.string(), y: z.string(), d: z.string() });

export async function loadVapidKeys(kv: Pick<Store, 'get'>): Promise<VapidKeys> {
  const [publicKey, secret] = await Promise.all([kv.get('vapid:public'), kv.get('vapid:private')]);
  if (!publicKey || !secret) throw new Error('No VAPID keys yet: run the Review site workflow first.');
  return { publicKey, privateJwk: privateKey.parse(JSON.parse(secret)) };
}

export async function vapidHeaders(endpoint: string, { publicKey, privateJwk }: VapidKeys, now = Date.now()): Promise<Record<string, string>> {
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + DAY / 2, sub: SUBJECT };
  const unsigned = `${text({ typ: 'JWT', alg: 'ES256' })}.${text(claims)}`;
  const key = await crypto.subtle.importKey('jwk', privateJwk, ECDSA, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  return { authorization: `vapid t=${unsigned}.${b64url(signature)}, k=${publicKey}`, ttl: String(DAY), urgency: 'normal' };
}

export async function subscriptionKey(endpoint: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return `sub:${b64url(digest)}`;
}

const subscribed = z.object({ endpoint: z.string() });

export function subscription(body: unknown): { endpoint: string } | null {
  const endpoint = subscribed.safeParse(body).data?.endpoint ?? '';
  return URL.canParse(endpoint) && new URL(endpoint).protocol === 'https:' ? { endpoint } : null;
}

const seenKey = (card: Announced): string => `${card.repo}#${card.number}@${card.sha}`;

const GONE = new Set([404, 410]);
const transient = (status: number): boolean => status === 0 || status === 429 || status >= 500;

async function tryAll(subs: { key: string; value: string | null }[], send: Send): Promise<{ key: string; status: number }[]> {
  return Promise.all(
    subs.map(async ({ key, value }) => ({ key, status: await send(subscribed.parse(JSON.parse(value ?? 'null')).endpoint).catch(() => 0) })),
  );
}

interface Announcement {
  cards: Announced[];
  kv: Store;
  send: Send;
}

export async function announce({ cards, kv, send }: Announcement): Promise<{ sent: number; fresh: number; retry: boolean }> {
  const seen = new Set(z.array(z.string()).parse(JSON.parse((await kv.get('announced')) ?? '[]')));
  const ready = cards.filter((c) => c.state === 'ready').map(seenKey);
  const fresh = ready.filter((k) => !seen.has(k));
  if (fresh.length === 0) return { sent: 0, fresh: 0, retry: false };
  const results = await tryAll(await kv.list('sub:'), send);
  await Promise.all(results.filter((r) => GONE.has(r.status)).map((r) => kv.delete(r.key)));
  const retry = results.length === 0 || results.some((r) => transient(r.status));
  if (!retry) await kv.put('announced', JSON.stringify(ready));
  return { sent: results.filter((r) => r.status > 0 && r.status < 300).length, fresh: fresh.length, retry };
}
