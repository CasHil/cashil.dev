import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';

const FOLDER = join(import.meta.dirname, '../../../public/images/highlights');
const PICTURE = { width: 1060, height: 520 };
const STAGE = '#142d66';
const SITE = 'https://cashil.dev';
const DECK = 'https://blog.cashil.dev/slides/brakes-were-the-accelerator/';
const GAME = 'https://user-images.githubusercontent.com/42659828/226493835-8d5977b3-9247-4f18-b1f2-edb444484055.png';
const SLIDES = [24, 5, 4];
const SECONDS_PER_SLIDE = 2;

interface Shot {
  browser: Browser;
  work: string;
  out: string;
}

const dataUrl = (file: string): string => `data:image/png;base64,${readFileSync(file).toString('base64')}`;

async function open(browser: Browser, url: string, size = PICTURE, scale = 1): Promise<Page> {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: scale, bypassCSP: true });
  const response = await page.goto(url, { waitUntil: 'load' });
  if (!response?.ok()) throw new Error(`${url} answered ${response?.status() ?? 'nothing'}, so its picture stays as it is.`);
  await page.waitForTimeout(3000);
  return page;
}

async function compose(browser: Browser, html: string, file: string): Promise<void> {
  const page = await browser.newPage({ viewport: PICTURE });
  await page.setContent(`<body style="margin:0;overflow:hidden;display:flex;height:100vh">${html}`);
  const missing = await page.evaluate<number>('[...document.images].filter(({ naturalWidth }) => naturalWidth === 0).length');
  if (missing > 0) throw new Error(`${missing} image(s) in ${file} did not load, so the picture stays as it is.`);
  await page.screenshot({ path: file });
  await page.close();
}

async function saveWebp(browser: Browser, from: string, out: string): Promise<void> {
  const page = await browser.newPage();
  await page.setContent(`<img src="${dataUrl(from)}">`);
  const webp = await page.evaluate<string>(`(() => {
    const canvas = Object.assign(document.createElement('canvas'), ${JSON.stringify(PICTURE)});
    canvas.getContext('2d').drawImage(document.images[0], 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.7).split(',')[1];
  })()`);
  writeFileSync(`${out}.webp`, Buffer.from(webp, 'base64'));
  await page.close();
}

async function fractals({ browser, work, out }: Shot): Promise<void> {
  const page = await open(browser, 'https://fractals.cashil.dev');
  await page.addStyleTag({ content: `
    .plate-dim, .plate-text { visibility: hidden !important }
    :has(> .plate) { position: fixed !important; inset: 0; z-index: 99; height: 100vh; margin: 0 !important; border: 0 !important }
    .plate { height: 100vh !important; min-height: 0 !important }` });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(work, 'fractals.png') });
  await saveWebp(browser, join(work, 'fractals.png'), out);
}

async function cashilDev({ browser, work, out }: Shot): Promise<void> {
  const home = await open(browser, SITE, { width: 560, height: 484 }, 2);
  await home.addStyleTag({ content: 'html { scrollbar-width: none } main :is(a, img, button) { visibility: hidden }' });
  await home.screenshot({ path: join(work, 'home.png') });
  const cv = await open(browser, `${SITE}/cv`, { width: 400, height: 1400 }, 3);
  await cv.addStyleTag({ content: 'header:not(article header) { display: none !important } main article { border-radius: 0 !important }' });
  await cv.locator('main article:visible').first().screenshot({ path: join(work, 'cv.png') });
  await compose(browser, `
    <img style="width:509px;height:440px;margin:40px 0 0 40px" src="${dataUrl(join(work, 'home.png'))}">
    <div style="width:431px;height:440px;margin:40px 0 0 40px;overflow:hidden;background:#fff"><img style="width:405px;margin:0 13px" src="${dataUrl(join(work, 'cv.png'))}"></div>
    <style>body { background: ${STAGE} }</style>`, join(work, 'site.png'));
  await saveWebp(browser, join(work, 'site.png'), out);
}

async function slidevBrand({ browser, work, out }: Shot): Promise<void> {
  for (const [place, slide] of SLIDES.entries()) {
    const page = await open(browser, `${DECK}#/${slide}?clicks=99`, { width: 1280, height: 720 });
    await page.locator('#slide-content').screenshot({ path: join(work, `slide-${slide}.png`) });
    await compose(browser, `<img style="margin:auto;height:470px" src="${dataUrl(join(work, `slide-${slide}.png`))}"><style>body{background:${STAGE}}</style>`, join(work, `deck-${place}.png`));
    await page.close();
  }
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', `1/${SECONDS_PER_SLIDE}`, '-i', join(work, 'deck-%d.png'), '-r', '25', '-c:v', 'libx264', '-crf', '24', '-preset', 'veryslow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}.mp4`]);
  await saveWebp(browser, join(work, `deck-${SLIDES.length - 1}.png`), out);
}

async function target({ browser, work, out }: Shot): Promise<void> {
  await compose(browser, `<img style="position:absolute;left:-200px;top:-128px;width:1440px" src="${GAME}">`, join(work, 'target.png'));
  await saveWebp(browser, join(work, 'target.png'), out);
}

export const stills = { fractals, cashilDev, slidevBrand, target };

async function takeStills(wanted: string[]): Promise<void> {
  const browser = await chromium.launch();
  const work = mkdtempSync(join(tmpdir(), 'project-stills-'));
  try {
    for (const [name, take] of Object.entries(stills)) {
      if (wanted.length === 0 || wanted.includes(name)) await take({ browser, work, out: join(FOLDER, name) });
    }
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
}

if (import.meta.main) await takeStills(process.argv.slice(2));
