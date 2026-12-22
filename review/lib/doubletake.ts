import { z } from 'zod';
import type { Shot } from './card.ts';

const options = z.object({ phone: z.boolean().optional(), dark: z.boolean().optional(), locale: z.string().optional() });
const results = z.object({
  sha: z.string(),
  problems: z.array(z.string()),
  none: z.string().nullable(),
  criteria: z.array(z.object({
    n: z.number(),
    title: z.string(),
    options,
    verdict: z.enum(['pass', 'fail', 'unchecked']),
    reason: z.string().nullable(),
    after: z.object({ clip: z.string().nullable() }).nullable(),
  })),
  pages: z.array(z.object({
    path: z.string(),
    options,
    look: z.enum(['same', 'different', 'unchecked']),
    before: z.string().nullable(),
    after: z.string().nullable(),
  })),
});
type Results = z.infer<typeof results>;

export interface Recorded {
  proof: { problems: string[]; none: string | null; criteria: { n: number; title: string; ok: boolean; error: string | null; clip: string | null; options: { phone?: boolean | undefined } }[] };
  shots: Shot[] | null;
}

export const recordedAt = (repo: string, number: number, sha: string): string =>
  `https://raw.githubusercontent.com/${repo}/doubletake-clips/pr-${number}/${sha.slice(0, 7)}`;

const variantOf = ({ phone, dark, locale }: z.infer<typeof options>): string =>
  [phone ? 'phone' : 'desktop', dark ? 'dark' : 'light', locale].filter(Boolean).join(' ');

function shotsIn(pages: Results['pages'], folder: string): Shot[] | null {
  if (pages.length === 0 || pages.some(({ look }) => look === 'unchecked')) return null;
  return pages.flatMap(({ path, options: shown, before, after }) =>
    (after ? [{ page: path, variant: variantOf(shown), before: before ? `${folder}/${before}` : null, after: `${folder}/${after}` }] : []));
}

export function recorded(data: unknown, sha: string, folder: string): Recorded | null {
  const read = results.safeParse(data).data;
  if (read?.sha !== sha) return null;
  const { problems, none, criteria, pages } = read;
  const played = criteria.map(({ n, title, options: shown, verdict, reason, after }) =>
    ({ n, title, ok: verdict === 'pass', error: reason, clip: after?.clip ?? null, options: { phone: shown.phone } }));
  return { proof: { problems, none, criteria: played }, shots: shotsIn(pages, folder) };
}
