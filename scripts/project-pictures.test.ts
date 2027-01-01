// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { pins, TAKEN_AT } from '../.github/actions/project-pictures/doubletake.ts';
import { scenes } from '../.github/actions/project-pictures/take.ts';
import { stills } from '../.github/actions/project-pictures/stills.ts';
import { render } from '../src/server/render';

const taken = ['doubletake', ...scenes.map(({ file }) => file)];

test.each(taken)('%s is in public/', (file) => {
  expect(existsSync(`public/images/highlights/${file}.webp`)).toBe(true);
});

test.each(taken)('the home page shows %s', (file) => {
  expect(render('/').html).toContain(`/images/highlights/${file}.webp`);
});

test.each(Object.keys(stills))('the projects page shows %s', (file) => {
  expect(render('/projects').html).toContain(`/images/highlights/${file}.webp`);
});

test('the film of Doubletake was taken again after this site moved to another version of it', () => {
  const [film = '', online = ''] = readFileSync(TAKEN_AT, 'utf8').split('\n');
  expect(film).toMatch(/^film [0-9a-f]{40}$/);
  expect(pins()).toHaveLength(1);
  expect(online, 'Take it again with `node .github/actions/project-pictures/take.ts`, and look at it.').toBe(`online ${pins().join(' ')}`);
});
