// @vitest-environment node
import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { pictures } from '../.github/actions/project-pictures/take.ts';
import { render } from '../src/server/render';

test.each(pictures('http://localhost').map(({ file }) => file))('the home page shows %s', (file) => {
  expect(existsSync(`public/images/highlights/${file}.webp`)).toBe(true);
  expect(render('/').html).toContain(`/images/highlights/${file}.webp`);
});
