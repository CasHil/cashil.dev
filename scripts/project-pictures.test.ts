import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { looksDifferent, pictures } from '../.github/actions/project-pictures/take.ts';

test('every picture it takes is one the home page shows', () => {
  const page = readFileSync('src/components/Intro/Highlights.tsx', 'utf8');
  for (const { file } of pictures('http://localhost')) {
    expect(existsSync(`public/images/highlights/${file}.webp`)).toBe(true);
    expect(page).toContain(`/images/highlights/${file}.webp`);
  }
});

test('noise from drawing the same page again is no new picture, a new look is', () => {
  expect(looksDifferent({ share: 0.0069 })).toBe(false);
  expect(looksDifferent({ share: 0.17 })).toBe(true);
});
