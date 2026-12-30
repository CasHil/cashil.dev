import { expect, it } from 'vitest';
import sites from '../.github/sites.json';

const LIVE_PROJECTS = ['blog', 'informatica', 'casperhildebrand', 'cashil-doubletake-docs', 'cashil-doubletake'];

it('lists sites with a name of their own and a repository, so none overwrites a site with its own workflow', () => {
  const names = sites.map(({ name }) => name);
  expect(names.filter((name) => !/^[a-z][a-z\d-]*$/.test(name) || LIVE_PROJECTS.includes(name))).toEqual([]);
  expect(new Set(names).size).toBe(names.length);
  expect(sites.filter(({ repository }) => !/^[\w.-]+\/[\w.-]+$/.test(repository))).toEqual([]);
});
