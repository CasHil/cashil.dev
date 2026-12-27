// @vitest-environment node
import { mkdtempSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { refresh } from '../.github/actions/project-pictures/take.ts';

const folder = mkdtempSync(join(tmpdir(), 'pictures-'));
const kept = join(folder, 'app.webp');
let look = '';
const app = createServer((_, response) => {
  response.setHeader('content-type', 'text/html');
  response.end(`<body style="margin:0;background:white"><div style="background:navy;${look}"></div>`);
});
let url = '';

beforeAll(async () => {
  await new Promise<void>((resolve) => app.listen(0, '127.0.0.1', resolve));
  const address = app.address();
  if (address === null || typeof address === 'string') throw new Error('The test app has no port.');
  url = `http://127.0.0.1:${address.port}/`;
});

afterAll(() => app.close());

async function oldPicture(): Promise<Buffer> {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  await page.goto(url);
  const shot = await page.screenshot();
  await browser.close();
  await writeFile(kept, shot);
  return shot;
}

test.each([
  { change: 'nothing', now: 'width:400px;height:200px', rewritten: false },
  { change: 'a few pixels', now: 'width:404px;height:200px', rewritten: false },
  { change: 'a bigger part', now: 'width:700px;height:200px', rewritten: true },
])('when $change changed in the app, the picture is rewritten: $rewritten', async ({ now, rewritten }) => {
  look = 'width:400px;height:200px';
  const old = await oldPicture();
  look = now;
  await refresh([{ file: 'app', url, width: 800 }], folder);
  expect(readFileSync(kept).equals(old)).toBe(!rewritten);
}, 30_000);
