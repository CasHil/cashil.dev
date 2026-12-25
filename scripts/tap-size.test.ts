import { expect, test } from 'vitest';
import { tooSmallToTap } from './tap-size.ts';

test("a rounding difference in the browser's measurement is not too small", () => {
  expect(tooSmallToTap(47.99993896484375)).toBe(false);
  expect(tooSmallToTap(48, 60)).toBe(false);
});

test('anything really under 48px is too small, on either side', () => {
  expect(tooSmallToTap(47.9)).toBe(true);
  expect(tooSmallToTap(60, 47.98)).toBe(true);
});
