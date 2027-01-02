import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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

interface Layout {
  name: string;
  film: string;
  shape: string;
}

const LAYOUTS: Layout[] = [
  { name: 'doubletake', film: 'split', shape: `scale=${FILM.width}:${FILM.height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${FILM.width}:${FILM.height}` },
  { name: 'doubletake-phone', film: 'clip-split', shape: 'split=2[card][rest];[card]crop=1040:210:0:0[card];[rest]crop=1040:1434:0:650[rest];[card][rest]vstack' },
];
const SAME_COLOURS_AS_THE_STILLS = 'scale=out_color_matrix=bt709:out_range=tv';
const TAGGED = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];

function save(frames: string, { name, shape }: Layout): void {
  const quietly = ['-loglevel', 'error', '-y'];
  const pictures = join(frames, '%04d.png');
  const file = join(FOLDER, name);
  const last = String(readdirSync(frames).length - 1);
  execFileSync('ffmpeg', [...quietly, '-framerate', String(FRAMES_PER_SECOND), '-i', pictures, '-filter_complex', `${shape},${SAME_COLOURS_AS_THE_STILLS}`, ...TAGGED, '-c:v', 'libx264', '-crf', '24', '-preset', 'veryslow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${file}.mp4`]);
  for (const [still, frame] of [[file, '0'], [`${file}-end`, last]] as const) {
    execFileSync('ffmpeg', [...quietly, '-start_number', frame, '-i', pictures, '-filter_complex', shape, '-frames:v', '1', '-quality', '90', `${still}.webp`]);
  }
}

async function takeDoubletake(): Promise<void> {
  const commit = newestCommit();
  const browser = await chromium.launch();
  const work = mkdtempSync(join(tmpdir(), 'project-film-'));
  try {
    for (const layout of LAYOUTS) {
      const frames = join(work, layout.name);
      mkdirSync(frames);
      await unpackFilm(browser, `https://raw.githubusercontent.com/CasHil/doubletake/${commit}/docs/images/${layout.film}.webp`, frames);
      save(frames, layout);
    }
    writeFileSync(TAKEN_AT, takenAt(commit, pins()));
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
}

if (import.meta.main) await takeDoubletake();
