import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';

const FOLDER = 'public/images/highlights';
const SIZE = { width: 800, height: 450 };
const CLIP_TOP = 185;
const QUALITY = 0.82;
const VISIBLE_STEP = 40;
const LARGEST_SAME_SHARE = 0.02;

interface Picture {
  file: string;
  url: string;
  width: number;
  dark?: boolean;
  prepare?: (page: Page) => Promise<void>;
}

async function showEndOfFirstProof(page: Page): Promise<void> {
  const clips = page.locator('img[src*="/clips/"]');
  await clips.first().waitFor({ timeout: 10_000 });
  const tops = await clips.evaluateAll(async (images, count) => {
    const shown = images.filter((image) => image instanceof HTMLImageElement).slice(0, count);
    for (const image of shown) {
      const data = await (await fetch(image.src)).arrayBuffer();
      const decoder = new ImageDecoder({ data, type: 'image/webp' });
      await Promise.all([decoder.tracks.ready, decoder.completed]);
      const { image: frame } = await decoder.decode({ frameIndex: (decoder.tracks.selectedTrack?.frameCount ?? 1) - 1 });
      const canvas = new OffscreenCanvas(frame.displayWidth, frame.displayHeight);
      canvas.getContext('2d')?.drawImage(frame, 0, 0);
      image.src = URL.createObjectURL(await canvas.convertToBlob());
      await image.decode();
    }
    return shown.map((image) => image.getBoundingClientRect().top);
  }, 2);
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, (tops[0] ?? CLIP_TOP) - CLIP_TOP);
}

async function fillFromTheLeft(page: Page): Promise<void> {
  await page.evaluate(() => {
    const picture = document.images[0];
    if (picture) picture.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:cover;object-position:left';
  });
}

export function pictures(doubletake: string): Picture[] {
  return [
    { file: 'doubletake-visual', url: doubletake, width: 1000, prepare: showEndOfFirstProof },
    { file: 'doubletake-visual-dark', url: doubletake, width: 1000, dark: true, prepare: showEndOfFirstProof },
    { file: 'olaf-slide', url: 'https://olaf.cashil.dev/', width: 1280 },
    { file: 'olaf-visual', url: 'https://olaf.cashil.dev/inspector-example.webp', width: 800, prepare: fillFromTheLeft },
    { file: 'fractals-visual', url: 'https://fractals.cashil.dev/', width: 1280 },
  ];
}

async function take(browser: Browser, { url, width, dark = false, prepare }: Picture): Promise<Buffer> {
  const viewport = { width, height: Math.round((width * SIZE.height) / SIZE.width) };
  const context = await browser.newContext({ viewport, bypassCSP: true, colorScheme: dark ? 'dark' : 'light' });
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
    const pixels = [now, before].map((canvas) => canvas?.getContext('2d')?.getImageData(0, 0, size.width, size.height).data ?? new Uint8ClampedArray());
    const [a = new Uint8ClampedArray(), b = a] = pixels;
    const moved = new Set([...a.keys()].filter((i) => Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > step).map((i) => Math.floor(i / 4)));
    return { webp: now?.toDataURL('image/webp', quality).split(',')[1] ?? '', share: moved.size / (size.width * size.height) };
  }, { sources, size: SIZE, quality: QUALITY, step: VISIBLE_STEP });
}

export const looksDifferent = ({ share }: Pick<Compared, 'share'>): boolean => share > LARGEST_SAME_SHARE;

async function refresh(doubletake: string): Promise<string[]> {
  const browser = await chromium.launch();
  const canvas = await browser.newPage();
  const renewed: string[] = [];
  for (const picture of pictures(doubletake)) {
    const path = `${FOLDER}/${picture.file}.webp`;
    const compared = await compare(canvas, await take(browser, picture), readFileSync(path));
    console.log(`${picture.file}: ${(compared.share * 100).toFixed(2)}% differs`);
    if (!looksDifferent(compared)) continue;
    writeFileSync(path, Buffer.from(compared.webp, 'base64'));
    renewed.push(picture.file);
  }
  await browser.close();
  return renewed;
}

if (import.meta.main) {
  const renewed = await refresh(process.argv[2] ?? 'http://localhost:4173');
  if (process.env['GITHUB_OUTPUT']) appendFileSync(process.env['GITHUB_OUTPUT'], `renewed=${renewed.join(' ')}\n`);
}
