import { z } from 'zod/mini';

const state = z.enum(['draft', 'ready', 'waiting', 'failing']);
const audience = z.enum(['casper', 'auto']);
export type State = z.infer<typeof state>;

export const card = z.object({
  repo: z.string(),
  number: z.number(),
  title: z.string(),
  sha: z.string(),
  head: z.optional(z.string()),
  base: z.optional(z.string()),
  onto: z.optional(z.nullable(z.string())),
  approved: z.optional(z.boolean()),
  fixing: z.optional(z.boolean()),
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
  audience: z.optional(audience),
  evidence: z.optional(z.object({
    checks: z.array(z.object({ name: z.string(), state: z.enum(['pass', 'fail', 'running']) })),
    areas: z.array(z.object({ area: z.string(), added: z.number(), removed: z.number() })),
  })),
  stack: z.optional(z.object({ at: z.number(), of: z.number() })),
});
export type Card = z.infer<typeof card>;
export type Shot = Card['shots'][number];


