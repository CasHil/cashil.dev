// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { pins, TAKEN_AT } from '../.github/actions/project-pictures/doubletake.ts';
import { pictures } from '../.github/actions/project-pictures/take.ts';
import { render } from '../src/server/render';

test.each(['doubletake-clip', 'doubletake-still', ...pictures.map(({ file }) => file)])('the home page shows %s', (file) => {
  expect(existsSync(`public/images/highlights/${file}.webp`)).toBe(true);
  expect(render('/').html).toContain(`/images/highlights/${file}.webp`);
});

test('the clip of Doubletake shows the version that this site puts online', () => {
  expect(pins(), 'Take it again with `node .github/actions/project-pictures/take.ts doubletake`, and look at it.').toEqual([readFileSync(TAKEN_AT, 'utf8').trim()]);
});
