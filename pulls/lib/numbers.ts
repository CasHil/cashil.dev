import { z } from 'zod/mini';

const week = z.object({
  needed: z.number(),
  merged: z.number(),
  reverted: z.number(),
  typical: z.nullable(z.number()),
  slowest: z.nullable(z.number()),
  unattended: z.nullable(z.number()),
  share: z.nullable(z.number()),
});
export type Week = z.infer<typeof week>;

export const numbers = z.object({ at: z.number(), now: week, before: week });
export type Numbers = z.infer<typeof numbers>;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function duration(ms: number | null): string {
  if (ms === null) return 'none';
  if (ms < MINUTE) return '< 1 min';
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min`;
  const [size, unit] = ms < DAY ? [HOUR, 'hour'] : [DAY, 'day'];
  const amount = (ms / size).toFixed(1).replace('.0', '');
  return `${amount} ${unit}${amount === '1' ? '' : 's'}`;
}

export interface Row {
  label: string;
  now: string;
  before: string;
}

export function rowsOf({ now, before }: Numbers): Row[] {
  const row = (label: string, value: (w: Week) => string): Row => ({ label, now: value(now), before: value(before) });
  return [
    row('Needed you', (w) => `${w.needed} of ${w.merged}`),
    row('Typical wait for you', (w) => duration(w.typical)),
    row('1 in 10 waited over', (w) => duration(w.slowest)),
    row('Wait without you', (w) => duration(w.unattended)),
    row('Reverted', (w) => `${w.reverted} of ${w.merged}`),
  ];
}
