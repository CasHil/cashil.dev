const SUBJECT = 'mailto:hello@cashil.dev';
const DAY = 24 * 60 * 60;
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' };

function b64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

const text = (value) => b64url(new TextEncoder().encode(JSON.stringify(value)));

export async function newVapidKeys() {
  const pair = await crypto.subtle.generateKey(ECDSA, true, ['sign', 'verify']);
  return {
    publicKey: b64url(await crypto.subtle.exportKey('raw', pair.publicKey)),
    privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey),
  };
}

export async function vapidHeaders(endpoint, { publicKey, privateJwk }, now = Date.now()) {
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + DAY / 2, sub: SUBJECT };
  const unsigned = `${text({ typ: 'JWT', alg: 'ES256' })}.${text(claims)}`;
  const key = await crypto.subtle.importKey('jwk', privateJwk, ECDSA, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  return { authorization: `vapid t=${unsigned}.${b64url(signature)}, k=${publicKey}`, ttl: String(DAY), urgency: 'normal' };
}

export async function subscriptionKey(endpoint) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return `sub:${b64url(digest)}`;
}

export function subscription(body) {
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
  return URL.canParse(endpoint) && new URL(endpoint).protocol === 'https:' ? { endpoint } : null;
}

const seenKey = (card) => `${card.repo}#${card.number}@${card.sha}`;

const GONE = new Set([404, 410]);
const transient = (status) => status === 0 || status === 429 || status >= 500;

async function tryAll(subs, send) {
  return Promise.all(subs.map(async ({ key, value }) => ({ key, status: await send(JSON.parse(value).endpoint).catch(() => 0) })));
}

export async function announce({ cards, kv, send }) {
  const seen = new Set(JSON.parse((await kv.get('announced')) ?? '[]'));
  const ready = cards.filter((c) => c.state === 'ready').map(seenKey);
  const fresh = ready.filter((k) => !seen.has(k));
  if (fresh.length === 0) return { sent: 0, fresh: 0, retry: false };
  const results = await tryAll(await kv.list('sub:'), send);
  await Promise.all(results.filter((r) => GONE.has(r.status)).map((r) => kv.delete(r.key)));
  const retry = results.length === 0 || results.some((r) => transient(r.status));
  if (!retry) await kv.put('announced', JSON.stringify(ready));
  return { sent: results.filter((r) => r.status > 0 && r.status < 300).length, fresh: fresh.length, retry };
}
