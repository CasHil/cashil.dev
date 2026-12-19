import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const MIN_CHANGED = 0.0002;

export interface Recheck {
  before: string;
  after: string;
}

export const readPng = (file: string): PNG => PNG.sync.read(fs.readFileSync(file));

function onCanvas(png: PNG, width: number, height: number): PNG {
  const canvas = new PNG({ width, height, fill: true });
  canvas.data.fill(255);
  PNG.bitblt(png, canvas, 0, 0, png.width, png.height, 0, 0);
  return canvas;
}

export function pixelDiff(before: PNG, after: PNG): { a: PNG; b: PNG; diff: PNG; width: number; height: number; changed: boolean } {
  const width = Math.max(before.width, after.width);
  const height = Math.max(before.height, after.height);
  const a = onCanvas(before, width, height);
  const b = onCanvas(after, width, height);
  const diff = new PNG({ width, height });
  const share = pixelmatch(a.data, b.data, diff.data, width, height, { threshold: 0.1 }) / (width * height);
  return { a, b, diff, width, height, changed: share > MIN_CHANGED };
}

export function changedAgain(file: string, recheck: Recheck | null): boolean {
  if (!recheck) return true;
  const before = path.join(recheck.before, file);
  const after = path.join(recheck.after, file);
  if (!fs.existsSync(before) || !fs.existsSync(after)) return true;
  return pixelDiff(readPng(before), readPng(after)).changed;
}
