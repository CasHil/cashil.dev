import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type Locator, type Page } from 'playwright';
import { pins, TAKEN_AT, withDemo } from './doubletake.ts';

const SIZE = { width: 800, height: 450 };
const PROOF = 'Choosing Green leaves only green chairs';
const SMALLEST_MARGIN = 4;
const ROOM_AROUND_THE_PROOF = '#bar, .sheet, .merge-box { padding-inline: 32px !important; } .criterion { margin-block: 32px !important; }';
const QUALITY = 0.82;
const VISIBLE_STEP = 40;
const LARGEST_SAME_SHARE = 0.02;

interface Picture {
  file: string;
  url: string;
  width: number;
  scale?: number;
  dark?: boolean;
  prepare?: (page: Page) => Promise<void>;
}

async function showLastFrame(clips: Locator): Promise<void> {
  await clips.evaluateAll(async (images) => {
    for (const image of images.filter((element) => element instanceof HTMLImageElement)) {
      const data = await (await fetch(image.src)).arrayBuffer();
      const decoder = new ImageDecoder({ data, type: 'image/webp' });
      await Promise.all([decoder.tracks.ready, decoder.completed]);
      const { image: frame } = await decoder.decode({ frameIndex: (decoder.tracks.selectedTrack?.frameCount ?? 1) - 1 });
      const canvas = new OffscreenCanvas(frame.displayWidth, frame.displayHeight);
      canvas.getContext('2d')?.drawImage(frame, 0, 0);
      image.src = URL.createObjectURL(await canvas.convertToBlob());
      await image.decode();
    }
  });
}

async function marginsAround(page: Page, proof: Locator): Promise<{ above: number; below: number }> {
  const actions = page.locator('article.card', { has: proof }).locator('.merge-box');
  const [bar, card, merge] = await Promise.all([page.locator('#bar'), proof, actions].map((part) => part.boundingBox()));
  if (!bar || !card || !merge) throw new Error(`The bar, the proof "${PROOF}" or the merge buttons are not on the page.`);
  return { above: card.y - bar.y - bar.height, below: merge.y - card.y - card.height };
}

async function frameOneProof(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Not now' }).click();
  await page.addStyleTag({ content: ROOM_AROUND_THE_PROOF });
  const proof = page.locator('.criterion', { hasText: PROOF });
  await proof.scrollIntoViewIfNeeded();
  await proof.locator('img').first().waitFor({ timeout: 10_000 });
  await showLastFrame(proof.locator('img'));
  const before = await marginsAround(page, proof);
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, (before.above - before.below) / 2);
  await page.waitForTimeout(500);
  const { above, below } = await marginsAround(page, proof);
  if (Math.min(above, below) < SMALLEST_MARGIN) throw new Error(`The proof does not fit between the bars (${above}px above, ${below}px below): change the width.`);
}

async function fillFromTheLeft(page: Page): Promise<void> {
  await page.evaluate(() => {
    const picture = document.images[0];
    if (picture) picture.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:cover;object-position:left';
  });
}

export function pictures(doubletake: string): Picture[] {
  return [
    { file: 'doubletake-visual', url: doubletake, width: 1000, scale: 2, prepare: frameOneProof },
    { file: 'doubletake-visual-dark', url: doubletake, width: 1000, scale: 2, dark: true, prepare: frameOneProof },
    { file: 'olaf-slide', url: 'https://olaf.cashil.dev/', width: 1280 },
    { file: 'olaf-visual', url: 'https://olaf.cashil.dev/inspector-example.webp', width: 800, prepare: fillFromTheLeft },
    { file: 'fractals-visual', url: 'https://fractals.cashil.dev/', width: 1280 },
  ];
}

async function take(browser: Browser, { url, width, scale = 1, dark = false, prepare }: Picture): Promise<Buffer> {
  const viewport = { width, height: Math.round((width * SIZE.height) / SIZE.width) };
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, bypassCSP: true, colorScheme: dark ? 'dark' : 'light' });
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

async function compare(page: Page, shot: Buffer, old: Buffer, scale = 1): Promise<Compared> {
  const sources = [`data:image/png;base64,${shot.toString('base64')}`, `data:image/webp;base64,${old.toString('base64')}`];
  const pixels = { width: SIZE.width * scale, height: SIZE.height * scale };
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
  }, { sources, size: pixels, quality: QUALITY, step: VISIBLE_STEP });
}

export async function refresh(wanted: Picture[], folder: string): Promise<void> {
  const browser = await chromium.launch();
  const canvas = await browser.newPage();
  for (const picture of wanted) {
    const path = `${folder}/${picture.file}.webp`;
    const compared = await compare(canvas, await take(browser, picture), readFileSync(path), picture.scale);
    console.log(`${picture.file}: ${(compared.share * 100).toFixed(2)}% differs`);
    if (compared.share > LARGEST_SAME_SHARE) writeFileSync(path, Buffer.from(compared.webp, 'base64'));
  }
  await browser.close();
}

async function takeDoubletake(folder: string): Promise<void> {
  const [commit, ...others] = pins();
  if (!commit || others.length > 0) throw new Error('The workflows use more than one version of Doubletake. Give them the same commit first.');
  await withDemo(commit, (demo) => refresh(pictures(demo).filter(({ url }) => url === demo), folder));
  writeFileSync(TAKEN_AT, `${commit}\n`);
}

if (import.meta.main) {
  const folder = join(import.meta.dirname, '../../../public/images/highlights');
  await takeDoubletake(folder);
  if (process.argv[2] !== 'doubletake') await refresh(pictures('').filter(({ url }) => url !== ''), folder);
}
