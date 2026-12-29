import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { takeClip } from './doubletake.ts';

const SIZE = { width: 800, height: 450 };
const QUALITY = 0.82;
const VISIBLE_STEP = 40;
const LARGEST_SAME_SHARE = 0.02;

interface Picture {
  file: string;
  url: string;
  width: number;
  prepare?: (page: Page) => Promise<void>;
}

async function fillFromTheLeft(page: Page): Promise<void> {
  await page.evaluate(() => {
    const picture = document.images[0];
    if (picture) picture.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:cover;object-position:left';
  });
}

export const pictures: Picture[] = [
  { file: 'olaf-slide', url: 'https://olaf.cashil.dev/', width: 1280 },
  { file: 'olaf-visual', url: 'https://olaf.cashil.dev/inspector-example.webp', width: 800, prepare: fillFromTheLeft },
  { file: 'fractals-visual', url: 'https://fractals.cashil.dev/', width: 1280 },
];

async function take(browser: Browser, { url, width, prepare }: Picture): Promise<Buffer> {
  const viewport = { width, height: Math.round((width * SIZE.height) / SIZE.width) };
  const context = await browser.newContext({ viewport, bypassCSP: true });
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
  await takeClip(await browser.newPage(), folder);
  await browser.close();
}

if (import.meta.main) {
  const folder = join(import.meta.dirname, '../../../public/images/highlights');
  await takeDoubletake(folder);
  if (process.argv[2] !== 'doubletake') await refresh(pictures, folder);
}
