// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { pins, TAKEN_AT } from '../.github/actions/project-pictures/doubletake.ts';
import { pictures } from '../.github/actions/project-pictures/take.ts';
import { render } from '../src/server/render';

test.each(pictures('http://localhost').map(({ file }) => file))('the home page shows %s', (file) => {
  expect(existsSync(`public/images/highlights/${file}.webp`)).toBe(true);
  expect(render('/').html).toContain(`/images/highlights/${file}.webp`);
});

test('the pictures of Doubletake show the version that this site puts online', () => {
  expect(pins(), 'Take them again with `node .github/actions/project-pictures/take.ts doubletake`, and look at them.').toEqual([readFileSync(TAKEN_AT, 'utf8').trim()]);
});
