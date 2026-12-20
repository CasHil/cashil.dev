import { z } from 'zod/mini';

const state = z.enum(['draft', 'ready', 'waiting', 'failing']);
export type State = z.infer<typeof state>;

const card = z.object({
  repo: z.string(),
  number: z.number(),
  title: z.string(),
  sha: z.string(),
  url: z.string(),
  preview: z.nullable(z.string()),
  summary: z.string(),
  none: z.nullable(z.string()),
  problems: z.array(z.string()),
  criteria: z.array(
    z.object({
      n: z.optional(z.number()),
      title: z.optional(z.string()),
      ok: z.boolean(),
      error: z.nullable(z.string()),
      phone: z.boolean(),
      clip: z.nullable(z.string()),
    }),
  ),
  shots: z.array(z.object({ page: z.string(), variant: z.string(), before: z.nullable(z.string()), after: z.string() })),
  state,
});
export type Card = z.infer<typeof card>;
export type Shot = Card['shots'][number];

export const cards = z.array(card);
