const ALGORITHM = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

function bytes(part) {
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
}

function decode(part) {
  return JSON.parse(new TextDecoder().decode(bytes(part)));
}

export function certsUrl(team) {
  return `https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`;
}

async function signed(token, certs) {
  const [head, body, signature] = token.split('.');
  if (!head || !body || !signature) return null;
  const jwk = certs.keys.find((k) => k.kid === decode(head).kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, ALGORITHM, false, ['verify']);
  const data = new TextEncoder().encode(`${head}.${body}`);
  return (await crypto.subtle.verify(ALGORITHM, key, bytes(signature), data)) ? decode(body) : null;
}

function trusted(claims, { team, aud, email, now }) {
  const fresh = claims.exp * 1000 > now;
  const ours = claims.iss === `https://${team}.cloudflareaccess.com` && [claims.aud].flat().includes(aud);
  return fresh && ours && claims.email === email;
}

export async function reviewer(token, { team, aud, email, certs, now = Date.now() }) {
  if (!token || !team || !aud || !email) return null;
  const claims = await signed(token, certs).catch(() => null);
  return claims && trusted(claims, { team, aud, email, now }) ? claims.email : null;
}
