import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { description } from '../.github/actions/project-pictures/description.ts';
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

test('the pull request shows each picture before and after, with three criteria at most', () => {
  const text = description(['a', 'b-dark', 'c', 'd'], 'old', 'new');
  expect(text).toContain('/old/public/images/highlights/d.webp) | ![d](https://raw.githubusercontent.com/CasHil/cashil.dev/new/public/images/highlights/d.webp) |');
  expect(text).toContain('Given / (kept, dark)\n   - When scroll to "Things I work on"\n   - And wait 3s\n   - Then see picture "b-dark.webp"');
  expect(text.match(/^\d\. /gm)).toHaveLength(3);
});
