// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { pins, TAKEN_AT } from '../.github/actions/project-pictures/doubletake.ts';
import { scenes } from '../.github/actions/project-pictures/take.ts';
import { render } from '../src/server/render';

const taken = ['doubletake', ...scenes.map(({ file }) => file)];

test.each(taken)('%s is in public/', (file) => {
  expect(existsSync(`public/images/highlights/${file}.webp`)).toBe(true);
});

test.each(taken)('the home page shows %s', (file) => {
  expect(render('/').html).toContain(`/images/highlights/${file}.webp`);
});

test('the pictures of Doubletake show the version that this site puts online', () => {
  expect(pins(), 'Take it again with `node .github/actions/project-pictures/take.ts`, and look at it.').toEqual([readFileSync(TAKEN_AT, 'utf8').trim()]);
});
