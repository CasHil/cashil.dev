import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';
import { newestCommit, pins, TAKEN_AT, takenAt } from './doubletake.ts';

const FOLDER = join(import.meta.dirname, '../../../public/images/highlights');
const FILM = { width: 1060, height: 520 };
const FRAMES_PER_SECOND = 25;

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

function save(frames: string, file: string): void {
  const shape = `scale=${FILM.width}:${FILM.height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${FILM.width}:${FILM.height}`;
  const film = ['-loglevel', 'error', '-y', '-framerate', String(FRAMES_PER_SECOND), '-i', join(frames, '%04d.png')];
  execFileSync('ffmpeg', [...film, '-vf', shape, '-c:v', 'libx264', '-crf', '24', '-preset', 'veryslow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${file}.mp4`]);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-sseof', '-0.1', '-i', `${file}.mp4`, '-frames:v', '1', '-quality', '90', `${file}.webp`]);
}

const BEFORE_ABOVE_AFTER = [
  'split=3[card][verdict][after]',
  '[card]crop=526:108:0:0[card]',
  '[verdict]crop=526:158:0:362[verdict]',
  '[after]crop=526:520:534:0[after]',
  '[card][verdict][after]vstack=3',
].join(';');
const BOTH_SIDES_HAVE_THEIR_OWN_CAPTION = '3.3';

function saveForPhones(file: string): void {
  const film = ['-loglevel', 'error', '-y', '-ss', BOTH_SIDES_HAVE_THEIR_OWN_CAPTION, '-i', `${file}.mp4`];
  execFileSync('ffmpeg', [...film, '-filter_complex', BEFORE_ABOVE_AFTER, '-c:v', 'libx264', '-crf', '20', '-preset', 'veryslow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${file}-phone.mp4`]);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-sseof', '-0.1', '-i', `${file}-phone.mp4`, '-frames:v', '1', '-quality', '90', `${file}-phone.webp`]);
}

async function takeDoubletake(): Promise<void> {
  const commit = newestCommit();
  const browser = await chromium.launch();
  const frames = mkdtempSync(join(tmpdir(), 'project-film-'));
  try {
    await unpackFilm(browser, `https://raw.githubusercontent.com/CasHil/doubletake/${commit}/docs/images/split.webp`, frames);
    save(frames, join(FOLDER, 'doubletake'));
    saveForPhones(join(FOLDER, 'doubletake'));
    writeFileSync(TAKEN_AT, takenAt(commit, pins()));
  } finally {
    await browser.close();
    rmSync(frames, { recursive: true, force: true });
  }
}

if (import.meta.main) await takeDoubletake();
