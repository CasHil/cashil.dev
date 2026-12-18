import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const MIN_CHANGED = 0.0002;

export const readPng = (file) => PNG.sync.read(fs.readFileSync(file));

function onCanvas(png, width, height) {
  const canvas = new PNG({ width, height, fill: true });
  canvas.data.fill(255);
  PNG.bitblt(png, canvas, 0, 0, png.width, png.height, 0, 0);
  return canvas;
}

export function pixelDiff(before, after) {
  const width = Math.max(before.width, after.width);
  const height = Math.max(before.height, after.height);
  const a = onCanvas(before, width, height);
  const b = onCanvas(after, width, height);
  const diff = new PNG({ width, height });
  const share = pixelmatch(a.data, b.data, diff.data, width, height, { threshold: 0.1 }) / (width * height);
  return { a, b, diff, width, height, changed: share > MIN_CHANGED };
}

export function changedAgain(file, recheck) {
  if (!recheck) return true;
  const [before, after] = [recheck.before, recheck.after].map((dir) => path.join(dir, file));
  if (!fs.existsSync(before) || !fs.existsSync(after)) return true;
  return pixelDiff(readPng(before), readPng(after)).changed;
}
