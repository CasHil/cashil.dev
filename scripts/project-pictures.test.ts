// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { billPictures, pins, TAKEN_AT } from '../.github/actions/project-pictures/doubletake.ts';
import { pictures } from '../.github/actions/project-pictures/take.ts';
import { render } from '../src/server/render';

const taken = [...billPictures, ...pictures.map(({ file }) => file)];

test.each(taken)('%s is in public/', (file) => {
  expect(existsSync(`public/images/highlights/${file}.webp`)).toBe(true);
});

test.each(taken.filter((file) => !file.endsWith('-nl')))('the English home page shows %s', (file) => {
  expect(render('/').html).toContain(`/images/highlights/${file}.webp`);
});

test('the pictures of Doubletake show the version that this site puts online', () => {
  expect(pins(), 'Take it again with `node .github/actions/project-pictures/take.ts doubletake`, and look at it.').toEqual([readFileSync(TAKEN_AT, 'utf8').trim()]);
});
