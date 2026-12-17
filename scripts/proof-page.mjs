// The proof for a PR: only what changed, as small before/after crops.
//
// CI shoots a build of main into screenshots-before/ and the PR's build
// into screenshots/ (scripts/screenshot.mjs), then runs this script. It compares
// each view pixel by pixel and, for every view that changed, crops before and
// after to the changed area. Unchanged views are left out: Casper judges whether
// a change is intended and complete from the least evidence that shows it.
//
// Writes:
// - dist/_proof/index.html: the changed views, crops side by side, with links
//   to the full screenshots;
// - dist/_proof/all.html: every screenshot of the PR, for when he wants more;
// - the PR comment (Markdown) to the path given as the third argument, with
//   {URL} where the preview address goes. It shows at most two crops inline.
//
//   node scripts/proof-page.mjs <title> <before-dir> <comment-file>
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [title = 'Proof', beforeArg = 'screenshots-before', commentArg = 'proof-comment.md'] = process.argv.slice(2);
const afterDir = path.join(root, 'screenshots');
const beforeDir = path.resolve(root, beforeArg);
const out = path.join(root, 'dist', '_proof');

// Frames caught mid-animation differ from run to run, so they never count.
const TIMING_DEPENDENT = new Set(['23_mobile_nav_sliding.png']);
// A view counts as changed when more than this share of its pixels differ.
const MIN_CHANGED = 0.0002;
const PAD = 48;

const pngs = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort() : []);
const shots = pngs(afterDir);
if (shots.length === 0) {
  console.error('No screenshots in screenshots/: run `pnpm run screenshot` first.');
  process.exit(1);
}
const label = (f) => f.replace(/\.png$/, '').replace(/^\d+_/, '').replace(/_/g, ' ');
const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Both images on one canvas of the larger size, white where one is shorter.
function onCanvas(png, width, height) {
  const canvas = new PNG({ width, height, fill: true });
  canvas.data.fill(255);
  PNG.bitblt(png, canvas, 0, 0, png.width, png.height, 0, 0);
  return canvas;
}

function crop(png, box) {
  const part = new PNG({ width: box.w, height: box.h });
  PNG.bitblt(png, part, box.x, box.y, box.w, box.h, 0, 0);
  return PNG.sync.write(part);
}

function compare(file) {
  const after = PNG.sync.read(fs.readFileSync(path.join(afterDir, file)));
  const beforePath = path.join(beforeDir, file);
  if (!fs.existsSync(beforePath)) return { file, isNew: true, after };
  const before = PNG.sync.read(fs.readFileSync(beforePath));
  const width = Math.max(before.width, after.width);
  const height = Math.max(before.height, after.height);
  const a = onCanvas(before, width, height);
  const b = onCanvas(after, width, height);
  const diff = new PNG({ width, height });
  const changed = pixelmatch(a.data, b.data, diff.data, width, height, { threshold: 0.1 });
  if (changed / (width * height) <= MIN_CHANGED) return null;

  // The smallest box around every changed pixel, plus some context.
  let x0 = width, y0 = height, x1 = 0, y1 = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      // pixelmatch paints differing pixels red (255, 0, 0).
      if (diff.data[i] === 255 && diff.data[i + 1] === 0 && diff.data[i + 2] === 0) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  const x = Math.max(0, x0 - PAD);
  const y = Math.max(0, y0 - PAD);
  const box = { x, y, w: Math.min(width, x1 + PAD + 1) - x, h: Math.min(height, y1 + PAD + 1) - y };
  return { file, before: crop(a, box), after: crop(b, box), share: changed / (width * height) };
}

fs.mkdirSync(path.join(out, 'full'), { recursive: true });
fs.mkdirSync(path.join(out, 'crops'), { recursive: true });
for (const f of shots) fs.copyFileSync(path.join(afterDir, f), path.join(out, 'full', f));

const changes = shots.filter((f) => !TIMING_DEPENDENT.has(f)).map(compare).filter(Boolean);
for (const c of changes) {
  if (c.isNew) continue;
  fs.writeFileSync(path.join(out, 'crops', `before-${c.file}`), c.before);
  fs.writeFileSync(path.join(out, 'crops', `after-${c.file}`), c.after);
}

const style = `<style>body{font:16px system-ui,sans-serif;margin:2rem auto;max-width:1300px;padding:0 1rem}
section{margin:2.5rem 0}.pair{display:grid;grid-template-columns:1fr 1fr;gap:1rem;align-items:start}
img{max-width:100%;border:1px solid #ddd}h2{font-size:1.1rem}.k{color:#666;font-size:.9rem}
main.all{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:2rem}figure{margin:0}</style>`;
const page = (heading, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(heading)}</title>${style}</head>
<body><h1>${escape(heading)}</h1>${body}</body></html>\n`;

const headline = changes.length
  ? `${changes.length} of ${shots.length} views changed`
  : `No visible change in ${shots.length} views`;
const sections = changes.map((c) => c.isNew
  ? `<section><h2>${escape(label(c.file))} (new view)</h2><a href="full/${c.file}"><img src="full/${c.file}" alt=""></a></section>`
  : `<section><h2>${escape(label(c.file))}</h2><div class="pair">
<figure><div class="k">Before (main)</div><img src="crops/before-${c.file}" alt="before"></figure>
<figure><div class="k">After (this PR) · <a href="full/${c.file}">full page</a></div><img src="crops/after-${c.file}" alt="after"></figure>
</div></section>`).join('\n');
fs.writeFileSync(path.join(out, 'index.html'), page(`${title}: ${headline}`,
  `<p>Compared with main; only the changed area of each view is shown. <a href="/">Open the preview</a> · <a href="all.html">all ${shots.length} screenshots</a></p>${sections}`));
fs.writeFileSync(path.join(out, 'all.html'), page(`${title}: all screenshots`,
  `<main class="all">${shots.map((f) => `<figure><div class="k">${escape(label(f))}</div><a href="full/${f}"><img src="full/${f}" alt="" loading="lazy"></a></figure>`).join('\n')}</main>`));

// The comment: the headline, then the first changed desktop view and the first
// changed phone view as crops. Everything else is one click away.
const isPhone = (f) => /mobile|_nl_360/.test(f);
const inline = [changes.find((c) => !c.isNew && !isPhone(c.file)), changes.find((c) => !c.isNew && isPhone(c.file))].filter(Boolean);
const lines = [`**${headline}** compared with main.`];
for (const c of inline) {
  lines.push('', `${label(c.file)}:`, '',
    '| Before | After |', '| --- | --- |',
    `| <img src="{URL}/_proof/crops/before-${c.file}" width="380"> | <img src="{URL}/_proof/crops/after-${c.file}" width="380"> |`);
}
const more = changes.length - inline.length;
lines.push('', [
  changes.length ? `[${more > 0 ? `${more} more changed view${more === 1 ? '' : 's'}` : 'changed views'}]({URL}/_proof/)` : null,
  '[preview]({URL})',
  `[all ${shots.length} screenshots]({URL}/_proof/all.html)`,
].filter(Boolean).join(' · '));
fs.writeFileSync(path.resolve(root, commentArg), lines.join('\n') + '\n');
console.log(`${headline}; proof page in dist/_proof/, comment in ${commentArg}`);
