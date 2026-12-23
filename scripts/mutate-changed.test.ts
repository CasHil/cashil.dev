import { expect, test } from 'vitest';
import strykerConfig from '../stryker.config.json';
import { changedRanges } from './mutate-changed.ts';

function diffOf(file: string): string {
  return `--- a/${file}\n+++ b/${file}\n@@ -18,2 +18,6 @@ export function example() {`;
}

test('a changed file becomes a range of lines to mutate', () => {
  expect(changedRanges(diffOf('src/App.tsx'))).toEqual(['src/App.tsx:18-23']);
});

test('brackets in a file name are escaped, or Stryker reads them as a pattern and refuses the range', () => {
  expect(changedRanges(diffOf('functions/cv/[file].ts'))).toEqual(['functions/cv/[[]file].ts:18-23']);
});

test('tests are not mutated', () => {
  expect(changedRanges(diffOf('src/App.test.tsx'))).toEqual([]);
});

test('the sandbox is outside node_modules, where Node refuses to run TypeScript', () => {
  expect(strykerConfig.tempDirName).not.toContain('node_modules');
});
