import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';
import { pins, TAKEN_AT } from './doubletake.ts';

const FOLDER = join(import.meta.dirname, '../../../public/images/highlights');
const PANEL = { width: 590, height: 332 };
const SCREEN = { width: 530, height: 260 };
const SLIDE_SHAPE = 16 / 9;
const CHART = '[data-vis$="/HolesFound"]';
const SAME_NUMBERS_EVERY_TIME = 23;
const DARK_TO_LIGHT = ['.04 .08 .47 .77 1', '.11 .19 .73 .9 1', '.28 .42 .9 .98 1'];
const TONES = DARK_TO_LIGHT.map((tones, channel) => `<feFunc${'RGB'.charAt(channel)} type="table" tableValues="${tones}"/>`).join('');

interface Source {
  file: string;
  url: string;
  width: number;
  from?: number;
  look?: string;
  play?: string;
}

const [commit = ''] = pins();

export const sources: Source[] = [
  { file: 'doubletake-visual', url: `https://raw.githubusercontent.com/CasHil/doubletake/${commit}/docs/images/log-in-still.webp`, width: 1296 },
  {
    file: 'blog-visual',
    url: 'https://blog.cashil.dev/posts/which-code-to-read/',
    width: 760,
    look: `html { scrollbar-gutter: auto !important; overflow: hidden } ${CHART} { position: fixed; inset: 0; width: 100vw; z-index: 9; margin: 0 !important; border: 0 !important; padding: 10px 60px !important; background: #fff } ${CHART} :is(figcaption, .people) { display: none } ${CHART} .axis { font-size: 36px; font-weight: 600; color: #000 } ${CHART} .number { font-size: 44px } ${CHART} .nobody { font-size: 30px; width: 260px; color: #000 }`,
  },
  {
    file: 'lessons-visual',
    url: 'https://informatica.cashil.dev/dia/B1.3/4',
    width: 980,
    from: 20,
    look: '.zoek-knoppen { display: none !important } .zoek-vak { height: 150px !important } .zoek-vak.is-open { font-size: 21px !important }',
    play: 'Speel binair af',
  },
  { file: 'olaf-visual', url: 'https://olaf.cashil.dev/inspector-example.webp', width: 1200, from: 426 },
];

async function photograph(browser: Browser, { url, width, from = 0, play, look = 'img { position: absolute; top: 0; left: 0; margin: 0; width: 100vw !important; height: auto !important }' }: Source): Promise<string> {
  const height = Math.round((width * SCREEN.height) / SCREEN.width);
  const page = await browser.newPage({ viewport: { width, height: Math.max(height + from, Math.round(width / SLIDE_SHAPE)) }, deviceScaleFactor: 2, reducedMotion: 'reduce', bypassCSP: true });
  await page.addInitScript((seed) => {
    let last = seed;
    Math.random = () => (last = (last * 16807) % 2147483647) / 2147483647;
  }, SAME_NUMBERS_EVERY_TIME);
  const response = await page.goto(url, { waitUntil: 'networkidle' });
  if (!response?.ok()) throw new Error(`${url} answered ${response?.status() ?? 'nothing'}, so its picture stays as it is.`);
  if (play) await page.getByText(play).click();
  await page.mouse.move(0, 0);
  await page.addStyleTag({ content: look });
  await page.waitForTimeout(4000);
  const shot = await page.screenshot({ animations: 'disabled', clip: { x: 0, y: from, width, height } });
  await page.close();
  return `data:image/png;base64,${shot.toString('base64')}`;
}

async function inSiteColours(browser: Browser, shot: string): Promise<Buffer> {
  const page = await browser.newPage({ viewport: PANEL, deviceScaleFactor: 2 });
  await page.setContent(`<style>body { margin: 0; height: 100vh; display: grid; place-items: center; background: #a9d8f5 } svg { position: absolute } img { width: ${SCREEN.width}px; height: ${SCREEN.height}px; filter: url(#tones) }</style>
    <svg width="0" height="0"><filter id="tones" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer>${TONES}</feComponentTransfer></filter></svg><img src="${shot}">`);
  const picture = await page.screenshot();
  await page.close();
  return picture;
}

export async function take(wanted: Source[], folder: string): Promise<void> {
  const browser = await chromium.launch();
  for (const source of wanted) {
    const input = await inSiteColours(browser, await photograph(browser, source));
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', '-', '-quality', '90', join(folder, `${source.file}.webp`)], { input });
  }
  await browser.close();
  writeFileSync(TAKEN_AT, `${commit}\n`);
}

if (import.meta.main) await take(sources, FOLDER);
