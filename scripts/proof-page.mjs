import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { chromium } from 'playwright';
import { changesManifest } from './proof-changes.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [title = 'Proof', beforeArg = 'screenshots-before', commentArg = 'proof-comment.md', ...recheckArgs] = process.argv.slice(2);
const afterDir = path.join(root, 'screenshots');
const beforeDir = path.resolve(root, beforeArg);
const [recheckBefore, recheckAfter] = recheckArgs.map((dir) => path.resolve(root, dir));
const out = path.join(root, 'dist', '_proof');

const TIMING_DEPENDENT = new Set(['23_mobile_nav_sliding.png']);
const MIN_CHANGED = 0.0002;
const [PAD, PAD_X] = [48, 120];
const JOIN = 10;
const SIDE_BY_SIDE_MAX = 620;
const PAGES = { overview: 'Home', mobile: 'Home', work: 'Work', education: 'Education', cv: 'CV', header: 'Header' };

const pngs = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.png')).toSorted() : []);
const shots = pngs(afterDir);
if (shots.length === 0) {
  console.error('No screenshots in screenshots/: run `pnpm run screenshot` first.');
  process.exit(1);
}
const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function describe(file) {
  const words = file.replace(/\.png$/, '').split('_').slice(1);
  const page = words.includes('nav') ? 'Bottom bar' : (PAGES[words[0]] ?? words[0]);
  const parts = [words.includes('mobile') ? 'phone' : 'desktop', words.includes('dark') ? 'dark' : 'light'];
  return { page, variant: [...parts, ...words.filter((w) => w === 'scrolled'), ...(words.includes('nl') ? ['Dutch'] : [])].join(' ') };
}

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

function changedPixels(diff, width) {
  const mask = new Uint8Array(diff.data.length / 4);
  const box = { x0: width, y0: Infinity, x1: 0, y1: 0 };
  for (let i = 0; i < mask.length; i++) {
    if (diff.data[i * 4] !== 255 || diff.data[i * 4 + 1] !== 0 || diff.data[i * 4 + 2] !== 0) continue;
    mask[i] = 1;
    const [x, y] = [i % width, Math.floor(i / width)];
    box.x0 = Math.min(box.x0, x);
    box.x1 = Math.max(box.x1, x);
    box.y0 = Math.min(box.y0, y);
    box.y1 = y;
  }
  return { mask, box };
}

function spread(mask, width, height, vertical) {
  const wide = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const [x, y] = [i % width, Math.floor(i / width)];
    for (let d = -JOIN; d <= JOIN; d++) {
      const nx = Math.min(width - 1, Math.max(0, x + (vertical ? 0 : d)));
      const ny = Math.min(height - 1, Math.max(0, y + (vertical ? d : 0)));
      wide[ny * width + nx] = 1;
    }
  }
  return wide;
}

function cropMask(mask, width, box) {
  const part = new Uint8Array(box.w * box.h);
  for (let y = 0; y < box.h; y++) part.set(mask.subarray((box.y + y) * width + box.x, (box.y + y) * width + box.x + box.w), y * box.w);
  return spread(spread(part, box.w, box.h, false), box.w, box.h, true);
}

function flood(mask, seen, start, width) {
  const r = { x0: Infinity, y0: Infinity, x1: 0, y1: 0 };
  const stack = [start];
  seen[start] = 1;
  while (stack.length) {
    const i = stack.pop();
    const [x, y] = [i % width, Math.floor(i / width)];
    Object.assign(r, { x0: Math.min(r.x0, x), y0: Math.min(r.y0, y), x1: Math.max(r.x1, x), y1: Math.max(r.y1, y) });
    for (const n of [i - 1, i + 1, i - width, i + width]) {
      if (seen[n] !== 0 || !mask[n] || Math.abs((n % width) - x) > 1) continue;
      stack.push(n);
      seen[n] = 1;
    }
  }
  return { x: r.x0, y: r.y0, w: r.x1 - r.x0 + 1, h: r.y1 - r.y0 + 1 };
}

function regions(mask, width) {
  const seen = new Uint8Array(mask.length);
  const found = [];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] && !seen[i]) found.push(flood(mask, seen, i, width));
  }
  return found;
}

const readPng = (file) => PNG.sync.read(fs.readFileSync(file));

function pixelDiff(before, after) {
  const width = Math.max(before.width, after.width);
  const height = Math.max(before.height, after.height);
  const a = onCanvas(before, width, height);
  const b = onCanvas(after, width, height);
  const diff = new PNG({ width, height });
  const share = pixelmatch(a.data, b.data, diff.data, width, height, { threshold: 0.1 }) / (width * height);
  return { a, b, diff, width, height, changed: share > MIN_CHANGED };
}

function changedAgain(file) {
  if (!recheckBefore || !recheckAfter) return true;
  const [before, after] = [recheckBefore, recheckAfter].map((dir) => path.join(dir, file));
  if (!fs.existsSync(before) || !fs.existsSync(after)) return true;
  return pixelDiff(readPng(before), readPng(after)).changed;
}

function compare(file) {
  const after = readPng(path.join(afterDir, file));
  const beforePath = path.join(beforeDir, file);
  if (!fs.existsSync(beforePath)) return { file, isNew: true, after: PNG.sync.write(after), width: after.width };
  const { a, b, diff, width, height, changed } = pixelDiff(readPng(beforePath), after);
  if (!changed || !changedAgain(file)) return null;

  const { mask, box: d } = changedPixels(diff, width);
  const x = Math.max(0, d.x0 - PAD_X);
  const y = Math.max(0, d.y0 - PAD);
  const box = { x, y, w: Math.min(width, d.x1 + PAD_X + 1) - x, h: Math.min(height, d.y1 + PAD + 1) - y };
  return { file, before: crop(a, box), after: crop(b, box), marks: regions(cropMask(mask, width, box), box.w), width: box.w, height: box.h };
}

const MARK_STYLE = '.m{position:absolute;border:2px solid #ffc800;border-radius:7px;background:rgba(255,200,0,.14);box-shadow:0 0 0 3px rgba(255,200,0,.28)}';
const pct = (v, of) => `${((v / of) * 100).toFixed(2)}%`;
const marksHtml = (c) => (c.marks ?? []).map((m) =>
  `<b class="m" style="left:${pct(m.x, c.width)};top:${pct(m.y, c.height)};width:${pct(m.w, c.width)};height:${pct(m.h, c.height)}"></b>`).join('');

const PAIR_STYLE = `body{margin:0;font:600 12px/1 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8b949e}
.card{display:inline-grid;gap:18px;padding:12px 14px 22px}.side{grid-auto-flow:column;align-items:start}
figure{margin:0;display:grid;gap:10px}figcaption{display:flex;align-items:center;gap:7px}
i{width:8px;height:8px;border-radius:50%;background:#8b949e}.after i{background:#ffd000}
img{display:block;border-radius:10px;box-shadow:0 0 0 1px rgba(140,149,159,.4),0 8px 24px rgba(31,35,40,.14)}
.shot{position:relative}${MARK_STYLE}`;

const dataUri = (buf) => `data:image/png;base64,${buf.toString('base64')}`;
const panel = (label, buf, marks = '') => `<figure class="${marks ? 'after' : ''}"><figcaption><i></i>${label}</figcaption><div class="shot"><img src="${dataUri(buf)}">${marks}</div></figure>`;
const pairHtml = (c) => `<!doctype html><style>${PAIR_STYLE}</style><div class="card${c.width <= SIDE_BY_SIDE_MAX ? ' side' : ''}">${
  c.isNew ? panel('New view', c.after, ' ') : panel('Before · main', c.before) + panel('After · this PR', c.after, marksHtml(c))}</div>`;

async function drawPairs(changes) {
  if (changes.length === 0) return;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: 2800, height: 900 } });
  for (const c of changes) {
    await page.setContent(pairHtml(c));
    await page.locator('.card').screenshot({ path: path.join(out, 'pairs', c.file), omitBackground: true });
  }
  await browser.close();
}

function byPage(changes) {
  const groups = new Map();
  for (const c of changes) {
    const { page } = describe(c.file);
    groups.set(page, [...(groups.get(page) ?? []), c]);
  }
  return [...groups.entries()];
}

const listed = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

const SLIDER = `oninput="this.parentNode.style.setProperty('--pos',this.value+'%')"`;
const viewHtml = (c) => c.isNew
  ? `<figure><figcaption>${escape(describe(c.file).variant)} · new view</figcaption><img src="full/${c.file}" alt=""></figure>`
  : `<figure><figcaption>${escape(describe(c.file).variant)} · <a href="full/${c.file}">full page</a></figcaption>
<div class="cmp"><img src="crops/before-${c.file}" alt="Before"><div class="a"><img src="crops/after-${c.file}" alt="After">${marksHtml(c)}</div>
<input type="range" value="50" aria-label="Slide from before to after" ${SLIDER}></div><div class="ends"><span>Before</span><span>After</span></div></figure>`;

const PAGE_STYLE = `<style>:root{color-scheme:light dark;--mute:#6e7781}body{font:16px/1.5 -apple-system,"Segoe UI",system-ui,sans-serif;margin:2.5rem auto;max-width:1100px;padding:0 1.25rem}
h1{font-size:1.6rem;margin:0 0 .25rem}h2{font-size:1.15rem;margin:3rem 0 1rem}p,figcaption,.ends{color:var(--mute)}figure{margin:0 0 2.5rem}figcaption{font-size:.9rem;margin-bottom:.5rem}
.cmp{position:relative;display:inline-block;--pos:50%;line-height:0}.cmp img{display:block;max-width:100%;border-radius:10px;box-shadow:0 0 0 1px #8c959f66}
.cmp .a{position:absolute;inset:0;clip-path:inset(0 0 0 var(--pos))}.cmp input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize}
.cmp::after{content:"";position:absolute;top:0;bottom:0;left:var(--pos);width:2px;background:#ffd000;pointer-events:none}
.ends{display:flex;justify-content:space-between;font-size:.8rem;max-width:100%}${MARK_STYLE}.raw .m{display:none}
main.all{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:2rem}main.all img{max-width:100%;border:1px solid #8c959f66}</style>`;
const page = (heading, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(heading)}</title>${PAGE_STYLE}</head>
<body><h1>${escape(heading)}</h1>${body}</body></html>\n`;

function writePages(groups, headline) {
  const sections = groups.map(([name, views]) => `<section><h2>${escape(name)}</h2>${views.map(viewHtml).join('\n')}</section>`).join('\n');
  const toggle = `<label><input type="checkbox" checked onchange="document.body.classList.toggle('raw',!this.checked)"> Mark changes in yellow</label>`;
  fs.writeFileSync(path.join(out, 'index.html'), page(`${title}: ${headline}`,
    `<p>Drag across each view to slide from main to this PR. ${toggle} · <a href="/">Open the preview</a> · <a href="all.html">All ${shots.length} screenshots</a></p>${sections}`));
  fs.writeFileSync(path.join(out, 'all.html'), page(`${title}: all screenshots`,
    `<main class="all">${shots.map((f) => `<figure><figcaption>${escape(`${describe(f).page}, ${describe(f).variant}`)}</figcaption><a href="full/${f}"><img src="full/${f}" alt="" loading="lazy"></a></figure>`).join('\n')}</main>`));
}

function groupMarkdown([name, [lead, ...rest]]) {
  const also = rest.length ? ` · also changed: ${rest.map((c) => describe(c.file).variant).join('; ')}` : '';
  return ['', `#### ${name}`, `<sub>${escape(describe(lead.file).variant)}${escape(also)}</sub>`, '',
    `<img src="{URL}/_proof/pairs/${lead.file}" alt="${escape(name)}, before and after">`];
}

function commentFor(groups, changed) {
  const links = `<sub>${escape(title)} · [Open the preview]({URL})${changed ? ' · [Slide between before and after]({URL}/_proof/)' : ''} · [All ${shots.length} screenshots]({URL}/_proof/all.html)</sub>`;
  if (changed === 0) return [`### No visible change`, `All ${shots.length} views look the same as on main.`, '', links].join('\n');
  return [`### ${changed} of ${shots.length} views changed`,
    `On ${listed(groups.map(([name]) => name))}. Yellow boxes mark what changed; each page shows one view.`,
    ...groups.flatMap(groupMarkdown), '', links].join('\n');
}

for (const dir of ['full', 'crops', 'pairs']) fs.mkdirSync(path.join(out, dir), { recursive: true });
for (const f of shots) fs.copyFileSync(path.join(afterDir, f), path.join(out, 'full', f));

const changes = shots.filter((f) => !TIMING_DEPENDENT.has(f)).map(compare).filter(Boolean);
for (const c of changes.filter((v) => !v.isNew)) {
  for (const kind of ['before', 'after']) fs.writeFileSync(path.join(out, 'crops', `${kind}-${c.file}`), c[kind]);
}


const groups = byPage(changes);
await drawPairs(groups.map(([, [lead]]) => lead));
const headline = changes.length ? `${changes.length} of ${shots.length} views changed` : `No visible change in ${shots.length} views`;
writePages(groups, headline);
fs.writeFileSync(path.join(out, 'changes.json'), JSON.stringify(changesManifest(groups, (file) => describe(file).variant)));
fs.writeFileSync(path.resolve(root, commentArg), commentFor(groups, changes.length) + '\n');
console.log(`${headline}; proof page in dist/_proof/, comment in ${commentArg}`);
