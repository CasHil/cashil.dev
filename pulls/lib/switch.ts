export const WIDELY_UNTIL = '2027-01-04T17:00:00-05:00';

export function mergesWidely(now: number): boolean {
  return now < Date.parse(WIDELY_UNTIL);
}
