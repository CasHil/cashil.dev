import { createHash } from 'node:crypto';
import type { Fetcher } from './kv.ts';

export type Pages = Record<string, string>;

const MOST_PAGES = 40;
const TIMEOUT_MS = 10_000;

export const visibleText = (html: string): string => html.replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const spread = (urls: string[]): string[] => urls.filter((_, i) => i % Math.ceil(urls.length / MOST_PAGES) === 0);

async function read(url: string, fetcher: Fetcher): Promise<string | null> {
  const response = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => null);
  return response?.ok ? response.text() : null;
}

async function textAt(url: string, fetcher: Fetcher): Promise<string> {
  const text = visibleText((await read(url, fetcher)) ?? '');
  return text && createHash('sha256').update(text).digest('hex').slice(0, 12);
}

async function textsOf(urls: string[], fetcher: Fetcher): Promise<Pages> {
  return Object.fromEntries(await Promise.all(urls.map(async (url) => [url, await textAt(url, fetcher)] as const)));
}

export async function livePages(site: string, fetcher: Fetcher): Promise<Pages> {
  const sitemap = (await read(`${site}/sitemap.xml`, fetcher)) ?? '';
  const paths = [...sitemap.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((found) => found[1] ?? '');
  const pages = await textsOf(spread(paths).map((path) => site + path), fetcher);
  return Object.fromEntries(Object.entries(pages).filter(([, text]) => text !== ''));
}

export async function changedLive(before: Pages, { sameText }: { sameText: boolean }, fetcher: Fetcher): Promise<string[]> {
  const now = await textsOf(Object.keys(before), fetcher);
  return Object.entries(before).filter(([url, text]) => !now[url] || (sameText && now[url] !== text)).map(([url]) => url);
}
