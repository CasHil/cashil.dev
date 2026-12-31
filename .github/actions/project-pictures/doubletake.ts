import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';

const WORKFLOWS = join(import.meta.dirname, '../../workflows');
const PIN = /doubletake(?:\/action@|\n\s+ref: )([0-9a-f]{40})/gi;
const QUALITY = 90;

export const TAKEN_AT = join(import.meta.dirname, 'doubletake-commit.txt');

export function pins(): string[] {
  const workflows = readdirSync(WORKFLOWS).map((file) => readFileSync(join(WORKFLOWS, file), 'utf8'));
  return [...new Set(workflows.flatMap((text) => [...text.matchAll(PIN)].map(([, commit = '']) => commit)))];
}

const LANGUAGES = {
  en: { suffix: '', texts: {} },
  nl: { suffix: '-nl', texts: { '€80': '€80', 'The bill': 'De rekening', 'How many people?': 'Hoeveel mensen?', 'Split the bill': 'Splitsen', '€20 each': '€20 p.p.' } },
};
const WIDTHS = { phone: 342, wide: 504 };
const SITE_COLOURS = ':root{--brand:#0a1d47!important;--text:#0a1d47!important;--line:#9aa5ba!important;--card:#fff!important}main{border-radius:0!important}section{padding-bottom:1.25rem!important}section div{display:none!important}*{animation:none!important;transition:none!important}';

export const billPictures = Object.values(LANGUAGES).flatMap(({ suffix }) =>
  ['before', 'after'].flatMap((moment) => Object.keys(WIDTHS).map((width) => `bill-${moment}-${width}${suffix}`)),
);

function run(command: string, args: string[], cwd: string): void {
  execFileSync(command, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
}

function checkOut(commit: string, folder: string): void {
  run('git', ['init', '-q'], folder);
  run('git', ['fetch', '-q', '--depth', '1', 'https://github.com/CasHil/doubletake', commit], folder);
  run('git', ['checkout', '-q', 'FETCH_HEAD', '--', 'demo'], folder);
}

async function start(folder: string): Promise<{ url: string; app: ChildProcess }> {
  const app = spawn(process.execPath, ['server.ts'], { cwd: join(folder, 'demo/app'), env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
  app.stdout.setEncoding('utf8');
  const started: unknown[] = await once(app.stdout, 'data');
  return { url: String(started[0]).trim(), app };
}

async function translate(page: Page, texts: Record<string, string>): Promise<void> {
  const missing = await page.evaluate((wanted) => {
    const elements = [...document.querySelectorAll('h1, label, button, strong')];
    const left = elements.filter((element) => !(element.textContent.trim() in wanted)).map((element) => element.textContent);
    for (const element of elements) element.textContent = wanted[element.textContent.trim()] ?? element.textContent;
    return left;
  }, texts);
  if (missing.length > 0) throw new Error(`Doubletake's example has text without a Dutch version: ${missing.join(', ')}`);
}

async function shoot(browser: Browser, url: string, moment: string, folder: string): Promise<void> {
  for (const [language, { suffix, texts }] of Object.entries(LANGUAGES)) {
    for (const [name, width] of Object.entries(WIDTHS)) {
      const page = await browser.newPage({ viewport: { width, height: 700 }, deviceScaleFactor: 2.5, colorScheme: 'light' });
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: SITE_COLOURS });
      if (language === 'nl') await translate(page, texts);
      const shot = await page.locator('main').screenshot();
      await page.close();
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', '-', '-quality', `${QUALITY}`, join(folder, `bill-${moment}-${name}${suffix}.webp`)], { input: shot });
    }
  }
}

export async function takeBills(browser: Browser, folder: string): Promise<void> {
  const [commit, ...others] = pins();
  if (!commit || others.length > 0) throw new Error('The workflows use more than one version of Doubletake. Give them the same commit first.');
  const checkout = mkdtempSync(join(tmpdir(), 'doubletake-'));
  try {
    checkOut(commit, checkout);
    for (const [moment, query] of [['before', ''], ['after', '/?people=4']] as const) {
      if (moment === 'after') run('git', ['apply', '--directory=demo/app', 'demo/changes/split/change.patch'], checkout);
      const { url, app } = await start(checkout);
      await shoot(browser, `${url}${query}`, moment, folder).finally(() => app.kill());
    }
  } finally {
    rmSync(checkout, { recursive: true, force: true });
  }
  writeFileSync(TAKEN_AT, `${commit}\n`);
}
