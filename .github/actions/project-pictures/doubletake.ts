import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from 'playwright';

const WORKFLOWS = join(import.meta.dirname, '../../workflows');
const PIN = /doubletake(?:\/action@|\n\s+ref: )([0-9a-f]{40})/gi;
const SECURE_PAGE = 'http://localhost/';
const WIDTH = 1024;
const QUALITY = 32;

export const TAKEN_AT = join(import.meta.dirname, 'doubletake-commit.txt');

export function pins(): string[] {
  const workflows = readdirSync(WORKFLOWS).map((file) => readFileSync(join(WORKFLOWS, file), 'utf8'));
  return [...new Set(workflows.flatMap((text) => [...text.matchAll(PIN)].map(([, commit = '']) => commit)))];
}

async function download(commit: string): Promise<Buffer> {
  const response = await fetch(`https://raw.githubusercontent.com/CasHil/doubletake/${commit}/docs/images/split.webp`);
  if (!response.ok) throw new Error(`Doubletake ${commit} has no docs/images/split.webp (${response.status}).`);
  return Buffer.from(await response.arrayBuffer());
}

interface Frame {
  png: string;
  seconds: number;
}

async function framesOf(page: Page, clip: Buffer): Promise<Frame[]> {
  await page.route(`${SECURE_PAGE}**`, (route) => route.fulfill(route.request().url().endsWith('.webp') ? { body: clip } : { body: '', contentType: 'text/html' }));
  await page.goto(SECURE_PAGE);
  return page.evaluate(async () => {
    const decoder = new ImageDecoder({ data: await (await fetch('/clip.webp')).arrayBuffer(), type: 'image/webp' });
    await Promise.all([decoder.tracks.ready, decoder.completed]);
    const frames = [];
    for (let frameIndex = 0; frameIndex < (decoder.tracks.selectedTrack?.frameCount ?? 0); frameIndex++) {
      const { image } = await decoder.decode({ frameIndex });
      const canvas = Object.assign(document.createElement('canvas'), { width: image.displayWidth, height: image.displayHeight });
      canvas.getContext('2d')?.drawImage(image, 0, 0);
      frames.push({ png: canvas.toDataURL('image/png').split(',')[1] ?? '', seconds: (image.duration ?? 0) / 1e6 });
      image.close();
    }
    return frames;
  });
}

function ffmpeg(...args: string[]): void {
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args]);
}

function shrink(frames: Frame[], clip: string, still: string): void {
  const folder = mkdtempSync(join(tmpdir(), 'doubletake-'));
  const look = ['-vf', `scale=${WIDTH}:-2:flags=lanczos`, '-quality', `${QUALITY}`, '-compression_level', '6'];
  try {
    frames.forEach(({ png }, n) => writeFileSync(join(folder, `${n}.png`), Buffer.from(png, 'base64')));
    const last = `${frames.length - 1}.png`;
    writeFileSync(join(folder, 'list.txt'), ['ffconcat version 1.0', ...frames.map(({ seconds }, n) => `file ${n}.png\nduration ${seconds}`), `file ${last}`].join('\n'));
    ffmpeg('-f', 'concat', '-i', join(folder, 'list.txt'), ...look, '-fps_mode', 'vfr', '-c:v', 'libwebp_anim', '-loop', '0', clip);
    ffmpeg('-i', join(folder, last), ...look, still);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

export async function takeClip(page: Page, folder: string): Promise<void> {
  const [commit, ...others] = pins();
  if (!commit || others.length > 0) throw new Error('The workflows use more than one version of Doubletake. Give them the same commit first.');
  shrink(await framesOf(page, await download(commit)), join(folder, 'doubletake-clip.webp'), join(folder, 'doubletake-still.webp'));
  writeFileSync(TAKEN_AT, `${commit}\n`);
}
