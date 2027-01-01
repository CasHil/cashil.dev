import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { newestCommit, pins, TAKEN_AT, takenAt } from './doubletake.ts';

const FOLDER = join(import.meta.dirname, '../../../public/images/highlights');
const FILM = { width: 1060, height: 520 };
const FRAMES_PER_SECOND = 25;
const READING_SECONDS = 3;
const PAUSE_AT = 120_000;
const SAME_NUMBERS_EVERY_TIME = 23;
const TEAL = '#0b6b78';
const PETROL = '#0a3d45';
const LIGHT_BLUE = '#a5d8e6';
const BROWN = '#2b1408';
const SNOW = '#e6e1de';
const CHART = '[data-vis$="/HolesFound"]';

interface Scene {
  file: string;
  url: string;
  width: number;
  look: string;
  seconds: number;
  pace: number;
  act?: (page: Page) => Promise<void>;
}


export const scenes: Scene[] = [
  {
    file: 'blog',
    url: 'https://blog.cashil.dev/posts/which-code-to-read/',
    width: 760,
    seconds: 5,
    pace: 0.6,
    look: `html { scrollbar-gutter: auto !important; overflow: hidden }
      ${CHART} { position: fixed; inset: 0; width: 100vw; z-index: 9; margin: 0 !important; border: 0 !important; padding: 4px 60px !important; background: ${TEAL} }
      ${CHART} * { color: #fff !important }
      ${CHART} .person { fill: #fff !important }
      ${CHART} :is(figcaption, .people) { display: none }
      ${CHART} .axis { font-size: 0 }
      ${CHART} .axis::after { content: 'security holes that 30 developers found, out of 7'; font-size: 34px; font-weight: 600 }
      ${CHART} .number { font-size: 44px; border-color: #fff !important }
      ${CHART} .nobody { font-size: 30px; width: 260px }`,
  },
  {
    file: 'lessons',
    url: 'https://informatica.cashil.dev/dia/B1.3/#/4',
    width: 980,
    seconds: 4,
    pace: 0.55,
    look: `body *, body { transition: none !important }
      .slidev-layout, .slidev-layout h1, .zoek :not(.zoek-vak, .zoek-klaar) { color: #fff !important }
      body, #page-root, #slide-container, #slide-content, .slidev-layout { background: ${PETROL} !important }
      .zoek :is(.zoek-klaar, .zoek-vak, .zoek-vak *) { color: ${PETROL} !important }
      .zoek-knoppen { visibility: hidden }
      .zoek-vak { height: 150px !important; background: #4c8d98 !important }
      .zoek-vak.is-open { background: #fff !important; font-size: 21px !important }
      .zoek-vak.is-doel, .zoek-klaar { background: ${LIGHT_BLUE} !important }`,
    act: (page) => page.getByText('Speel binair af').dispatchEvent('click'),
  },
  {
    file: 'olaf',
    url: 'https://olaf.cashil.dev/inspector/',
    width: 640,
    seconds: 4,
    pace: 0.5,
    look: `.inspector { --panel: ${BROWN}; --found: #fff; --quiet-on-ink: #a8958b }
      .demo { position: fixed; inset: 0; z-index: 9; background: ${SNOW} }
      .demo .picture { margin: 0; padding: 14px 28px 12px } .demo .strip { height: 68px; margin: 3px 0 5px } .demo .picture > .label { display: none }
      .demo .play, #why { display: none } .demo .says { order: 1; flex: 1; margin: 0; padding: 14px 28px 0; background: ${SNOW} } .demo .says p { font-size: 32px; color: ${BROWN} }`,
    act: async (page) => {
      await page.getByText('Faster clip').dispatchEvent('click');
      await page.getByText('Noisy clip').dispatchEvent('click');
    },
  },
];

async function filmPage(browser: Browser, { url, width, look, seconds, pace, act }: Scene, folder: string): Promise<void> {
  const height = Math.round((width * FILM.height) / FILM.width);
  const page = await browser.newPage({ viewport: { width, height: Math.max(height, Math.round((width * 9) / 16)) }, deviceScaleFactor: FILM.width / width, bypassCSP: true });
  await page.clock.install({ time: 0 });
  await page.addInitScript((seed) => {
    let last = seed;
    Math.random = () => (last = (last * 16807) % 2147483647) / 2147483647;
  }, SAME_NUMBERS_EVERY_TIME);
  const response = await page.goto(url, { waitUntil: 'networkidle' });
  if (!response?.ok()) throw new Error(`${url} answered ${response?.status() ?? 'nothing'}, so its film stays as it is.`);
  await page.waitForTimeout(6000);
  await page.clock.pauseAt(PAUSE_AT);
  await page.addStyleTag({ content: look });
  await page.waitForTimeout(1500);
  await act?.(page);
  for (let frame = 0; frame < seconds * FRAMES_PER_SECOND; frame++) {
    writeFileSync(join(folder, `${String(frame).padStart(4, '0')}.png`), await page.screenshot({ clip: { x: 0, y: 0, width, height } }));
    await page.clock.runFor(Math.round((1000 / FRAMES_PER_SECOND) * pace));
  }
  await page.close();
}

async function unpackFilm(browser: Browser, url: string, folder: string): Promise<void> {
  const page = await browser.newPage({ bypassCSP: true });
  await page.goto(url);
  const frames = await page.evaluate(async (perSecond) => {
    const decoder = new ImageDecoder({ type: 'image/webp', data: await (await fetch(location.href)).arrayBuffer() });
    await decoder.tracks.ready;
    const count = decoder.tracks.selectedTrack?.frameCount ?? 0;
    const pictures: { picture: string; times: number }[] = [];
    for (let frameIndex = 0; frameIndex < count; frameIndex++) {
      const { image } = await decoder.decode({ frameIndex });
      const canvas = Object.assign(document.createElement('canvas'), { width: image.displayWidth, height: image.displayHeight });
      canvas.getContext('2d')?.drawImage(image, 0, 0);
      pictures.push({ picture: canvas.toDataURL('image/png').split(',')[1] ?? '', times: Math.max(1, Math.round(((image.duration ?? 0) / 1_000_000) * perSecond)) });
    }
    return pictures;
  }, FRAMES_PER_SECOND);
  await page.close();
  frames.flatMap(({ picture, times }) => Array.from({ length: times }, () => picture)).forEach((picture, frame) => writeFileSync(join(folder, `${String(frame).padStart(4, '0')}.png`), picture, 'base64'));
}

function save(frames: string, file: string, hold: number): void {
  const shape = `scale=${FILM.width}:${FILM.height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${FILM.width}:${FILM.height}`;
  const film = ['-loglevel', 'error', '-y', '-framerate', String(FRAMES_PER_SECOND), '-i', join(frames, '%04d.png')];
  execFileSync('ffmpeg', [...film, '-vf', `${shape},tpad=stop_mode=clone:stop_duration=${hold}`, '-c:v', 'libx264', '-crf', '24', '-preset', 'veryslow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${file}.mp4`]);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-sseof', '-0.1', '-i', `${file}.mp4`, '-frames:v', '1', '-quality', '90', `${file}.webp`]);
}

export async function take(wanted: Scene[], folder: string): Promise<void> {
  const commit = newestCommit();
  const doubletake = `https://raw.githubusercontent.com/CasHil/doubletake/${commit}/docs/images/split.webp`;
  const browser = await chromium.launch();
  const work = mkdtempSync(join(tmpdir(), 'project-films-'));
  const film = async (file: string, hold: number, shoot: (frames: string) => Promise<void>): Promise<void> => {
    const frames = join(work, file);
    mkdirSync(frames);
    await shoot(frames);
    save(frames, join(folder, file), hold);
  };
  try {
    await Promise.all([
      film('doubletake', 0, (frames) => unpackFilm(browser, doubletake, frames)),
      ...wanted.map((scene) => film(scene.file, READING_SECONDS, (frames) => filmPage(browser, scene, frames))),
    ]);
    writeFileSync(TAKEN_AT, takenAt(commit, pins()));
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
}

if (import.meta.main) await take(scenes, FOLDER);
