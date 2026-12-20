import { z } from 'zod';

const ALGORITHM = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

const header = z.object({ kid: z.string().optional() });
const claimsSchema = z.object({
  exp: z.number(),
  iss: z.string(),
  aud: z.union([z.string(), z.array(z.string())]),
  email: z.string(),
});
type Claims = z.infer<typeof claimsSchema>;

const certsSchema = z.object({ keys: z.array(z.object({ kid: z.string().optional(), kty: z.string(), n: z.string(), e: z.string() })) });
export type Certs = z.infer<typeof certsSchema>;
export const parseCerts = (value: unknown): Certs => certsSchema.safeParse(value).data ?? { keys: [] };

function bytes(part: string): Uint8Array<ArrayBuffer> {
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
}

function decode(part: string): unknown {
  return JSON.parse(new TextDecoder().decode(bytes(part)));
}

export function certsUrl(team: string): string {
  return `https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`;
}

async function signed(token: string, certs: Certs): Promise<Claims | null> {
  const [head, body, signature] = token.split('.');
  if (!head || !body || !signature) return null;
  const { kid } = header.parse(decode(head));
  const jwk = certs.keys.find((k) => k.kid === kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, ALGORITHM, false, ['verify']);
  const data = new TextEncoder().encode(`${head}.${body}`);
  return (await crypto.subtle.verify(ALGORITHM, key, bytes(signature), data)) ? claimsSchema.parse(decode(body)) : null;
}

export function emailList(value: string | undefined): string[] {
  return (value ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
}

interface Expected {
  team: string;
  aud: string;
  emails: string[];
  now: number;
}

function trusted(claims: Claims, { team, aud, emails, now }: Expected): boolean {
  const fresh = claims.exp * 1000 > now;
  const ours = claims.iss === `https://${team}.cloudflareaccess.com` && [claims.aud].flat().includes(aud);
  return fresh && ours && emails.includes(claims.email.toLowerCase());
}

interface Login {
  team: string | undefined;
  aud: string | undefined;
  emails: string[];
  certs: Certs;
  now?: number;
}

export async function reviewer(token: string | null, { team, aud, emails, certs, now = Date.now() }: Login): Promise<string | null> {
  if (!token || !team || !aud || emails.length === 0) return null;
  const claims = await signed(token, certs).catch(() => null);
  return claims && trusted(claims, { team, aud, emails, now }) ? claims.email : null;
}
