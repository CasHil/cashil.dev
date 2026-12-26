import { expect, test } from 'vitest';
import { reaches } from './page-check.size.ts';

test('a size the browser rounds a hair below the minimum reaches it, and one that is really too small does not', () => {
  expect(reaches(47.99993896484375, 48)).toBe(true);
  expect(reaches(48, 48)).toBe(true);
  expect(reaches(47.9, 48)).toBe(false);
});
