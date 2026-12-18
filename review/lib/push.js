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

export async function announce({ cards, kv, send }) {
  const seen = new Set(JSON.parse((await kv.get('announced')) ?? '[]'));
  const fresh = cards.filter((c) => c.state === 'ready' && !seen.has(seenKey(c)));
  if (fresh.length === 0) return { sent: 0, fresh: 0 };
  const subs = await kv.list('sub:');
  const results = await Promise.all(subs.map(async ({ key, value }) => ({ key, status: await send(JSON.parse(value).endpoint) })));
  await Promise.all(results.filter((r) => r.status === 404 || r.status === 410).map((r) => kv.delete(r.key)));
  const ready = cards.filter((c) => c.state === 'ready').map(seenKey);
  await kv.put('announced', JSON.stringify(ready));
  return { sent: results.filter((r) => r.status < 300).length, fresh: fresh.length };
}
