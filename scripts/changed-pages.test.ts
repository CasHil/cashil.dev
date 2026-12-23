import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { changedPages } from './changed-pages.ts';

function built(pages: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'pages-'));
  for (const [file, html] of Object.entries(pages)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), html);
  }
  return root;
}

test('names every page that differs, those with other words first, and new and removed pages too', () => {
  const before = built({ 'index.html': '<p>Home</p>', 'les/A1/index.html': '<p>One</p>', 'les/A2/index.html': '<p>Two</p>', 'les/A3/index.html': '<p>Gone</p>', '404.html': 'x' });
  const after = built({ 'index.html': '<p>Home</p>', 'les/A1/index.html': '<p class="b">One</p>', 'les/A2/index.html': '<p>Too</p>', 'les/A4/index.html': '<p>New</p>', '404.html': 'y' });
  expect(changedPages(before, after)).toEqual(['/404', '/les/A2/', '/les/A3/', '/les/A4/', '/les/A1/']);
  expect(changedPages(before, before)).toEqual([]);
});

test('a site without a build before counts every page as changed', () => {
  expect(changedPages('nowhere', built({ 'index.html': '<p>Home</p>' }))).toEqual(['/']);
});
