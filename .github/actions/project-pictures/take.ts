import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { takeBills } from './doubletake.ts';

const SIZE = { width: 1180, height: 664 };
const QUALITY = 0.9;
const VISIBLE_STEP = 40;
const LARGEST_SAME_SHARE = 0.02;

interface Picture {
  file: string;
  url: string;
  width: number;
  prepare?: (page: Page) => Promise<void>;
}

const FONT = readFileSync(join(import.meta.dirname, '../../../public/fonts/gabarito-latin-v1.woff2')).toString('base64');
const OLAF_LOOK = `
  @font-face { font-family: Gabarito; src: url(data:font/woff2;base64,${FONT}); font-weight: 400 900 }
  body { all: unset; position: fixed; inset: 0; box-sizing: border-box; display: grid; grid-template-rows: 1fr 1fr; row-gap: 6px; padding: 16px 0; background: #2b1408; color: #fff; font: 800 27px/1.1 Gabarito }
  div { display: grid; grid-template-columns: 104px 1fr; align-items: center; padding-left: 30px }
  div + div { border-top: 2.5px solid #6b5042 }
  svg { width: 426px; overflow: hidden; stroke: #8f7263; stroke-width: 9; stroke-linecap: round; fill: none }
  svg .shared { stroke: #a9d8f5; stroke-width: 20 }`;

async function clipAboveSong(page: Page): Promise<void> {
  await page.evaluate(async (look) => {
    const dots = document.querySelector('svg:has(.shared)');
    if (!dots) throw new Error('The page of Olaf has no picture with shared dots any more.');
    const rows = [['clip', '-12 40 512 168'], ['song', '-12 364 512 168']].map(([name = '', part = '']) => {
      const row = document.createElement('div');
      const picture = document.importNode(dots, true);
      picture.setAttribute('viewBox', part);
      row.append(name, picture);
      return row;
    });
    document.head.innerHTML = `<style>${look}</style>`;
    document.body.replaceChildren(...rows);
    await document.fonts.load('800 27px Gabarito');
  }, OLAF_LOOK);
}

export const pictures: Picture[] = [{ file: 'olaf-visual', url: 'https://olaf.cashil.dev/', width: 590, prepare: clipAboveSong }];

async function take(browser: Browser, { url, width, prepare }: Picture): Promise<Buffer> {
  const viewport = { width, height: Math.round((width * SIZE.height) / SIZE.width) };
  const context = await browser.newContext({ viewport, bypassCSP: true, deviceScaleFactor: SIZE.width / width });
  const page = await context.newPage();
  const response = await page.goto(url, { waitUntil: 'networkidle' });
  if (!response?.ok()) throw new Error(`${url} answered ${response?.status() ?? 'nothing'}, so its picture stays as it is.`);
  await prepare?.(page);
  await page.waitForTimeout(1500);
  const shot = await page.screenshot({ animations: 'disabled' });
  await context.close();
  return shot;
}

interface Compared {
  webp: string;
  share: number;
}

async function compare(page: Page, shot: Buffer, old: Buffer): Promise<Compared> {
  const sources = [`data:image/png;base64,${shot.toString('base64')}`, `data:image/webp;base64,${old.toString('base64')}`];
  return page.evaluate(async ({ sources: urls, size, quality, step }) => {
    const draw = async (url: string): Promise<HTMLCanvasElement> => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), size);
      const context = canvas.getContext('2d');
      if (context) context.imageSmoothingQuality = 'high';
      context?.drawImage(image, 0, 0, size.width, size.height);
      return canvas;
    };
    const [now, before] = await Promise.all(urls.map(draw));
    const drawn = [now, before].map((canvas) => canvas?.getContext('2d')?.getImageData(0, 0, size.width, size.height).data ?? new Uint8ClampedArray());
    const [a = new Uint8ClampedArray(), b = a] = drawn;
    const moved = new Set([...a.keys()].filter((i) => Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > step).map((i) => Math.floor(i / 4)));
    return { webp: now?.toDataURL('image/webp', quality).split(',')[1] ?? '', share: moved.size / (size.width * size.height) };
  }, { sources, size: SIZE, quality: QUALITY, step: VISIBLE_STEP });
}

export async function refresh(wanted: Picture[], folder: string): Promise<void> {
  const browser = await chromium.launch();
  const canvas = await browser.newPage();
  for (const picture of wanted) {
    const path = `${folder}/${picture.file}.webp`;
    const compared = await compare(canvas, await take(browser, picture), readFileSync(path));
    console.log(`${picture.file}: ${(compared.share * 100).toFixed(2)}% differs`);
    if (compared.share > LARGEST_SAME_SHARE) writeFileSync(path, Buffer.from(compared.webp, 'base64'));
  }
  await browser.close();
}

async function takeDoubletake(folder: string): Promise<void> {
  const browser = await chromium.launch();
  await takeBills(browser, folder);
  await browser.close();
}

if (import.meta.main) {
  const folder = join(import.meta.dirname, '../../../public/images/highlights');
  await takeDoubletake(folder);
  if (process.argv[2] !== 'doubletake') await refresh(pictures, folder);
}
