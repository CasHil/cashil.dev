import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { chromium } from 'playwright';
import { changesManifest } from './proof-changes.ts';
import { changedAgain, pixelDiff, readPng } from './proof-diff.ts';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface NewView {
  file: string;
  isNew: true;
  after: Buffer;
  width: number;
}

interface ChangedView {
  file: string;
  isNew: false;
  before: Buffer;
  after: Buffer;
  marks: Box[];
  width: number;
  height: number;
}

type View = NewView | ChangedView;
type Group = [string, [View, ...View[]]];

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [title = 'Proof', beforeArg = 'screenshots-before', commentArg = 'proof-comment.md', ...recheckArgs] = process.argv.slice(2);
const afterDir = process.env['PROOF_AFTER'] ? path.resolve(process.env['PROOF_AFTER']) : path.join(root, 'screenshots');
const beforeDir = path.resolve(root, beforeArg);
const [recheckBefore, recheckAfter] = recheckArgs.map((dir) => path.resolve(root, dir));
const recheck = recheckBefore && recheckAfter ? { before: recheckBefore, after: recheckAfter } : null;
const out = process.env['PROOF_OUT'] ? path.resolve(process.env['PROOF_OUT']) : path.join(root, 'dist', '_proof');

const TIMING_DEPENDENT = new Set(['23_mobile_nav_sliding.png']);
const [PAD, PAD_X] = [48, 120];
const JOIN = 10;
const SIDE_BY_SIDE_MAX = 620;
const PAGES: Record<string, string> = { overview: 'Home', mobile: 'Home', work: 'Work', education: 'Education', cv: 'CV', header: 'Header' };

const pngs = (dir: string): string[] => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.png')).toSorted() : []);
const shots = pngs(afterDir);
if (shots.length === 0) {
  console.error('No screenshots in screenshots/: run `pnpm run screenshot` first.');
  process.exit(1);
}
const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (s: string): string => s.replace(/[&<>"]/g, (c) => ENTITIES[c] ?? c);

function describe(file: string): { page: string; variant: string } {
  const words = file.replace(/\.png$/, '').split('_').slice(1);
  const first = words[0] ?? '';
  const page = words.includes('nav') ? 'Bottom bar' : (PAGES[first] ?? first);
  const parts = [words.includes('mobile') ? 'phone' : 'desktop', words.includes('dark') ? 'dark' : 'light'];
  return { page, variant: [...parts, ...words.filter((w) => w === 'scrolled'), ...(words.includes('nl') ? ['Dutch'] : [])].join(' ') };
}

function crop(png: PNG, box: Box): Buffer {
  const part = new PNG({ width: box.w, height: box.h });
  PNG.bitblt(png, part, box.x, box.y, box.w, box.h, 0, 0);
  return PNG.sync.write(part);
}

function changedPixels(diff: PNG, width: number): { mask: Uint8Array; box: { x0: number; y0: number; x1: number; y1: number } } {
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

function spread(mask: Uint8Array, width: number, height: number, vertical: boolean): Uint8Array {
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

function cropMask(mask: Uint8Array, width: number, box: Box): Uint8Array {
  const part = new Uint8Array(box.w * box.h);
  for (let y = 0; y < box.h; y++) part.set(mask.subarray((box.y + y) * width + box.x, (box.y + y) * width + box.x + box.w), y * box.w);
  return spread(spread(part, box.w, box.h, false), box.w, box.h, true);
}

function flood(mask: Uint8Array, seen: Uint8Array, start: number, width: number): Box {
  const r = { x0: Infinity, y0: Infinity, x1: 0, y1: 0 };
  const stack = [start];
  seen[start] = 1;
  while (stack.length) {
    const i = stack.pop() ?? start;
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

function regions(mask: Uint8Array, width: number): Box[] {
  const seen = new Uint8Array(mask.length);
  const found: Box[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] && !seen[i]) found.push(flood(mask, seen, i, width));
  }
  return found;
}

function compare(file: string): View | null {
  const after = readPng(path.join(afterDir, file));
  const beforePath = path.join(beforeDir, file);
  if (!fs.existsSync(beforePath)) return { file, isNew: true, after: PNG.sync.write(after), width: after.width };
  const { a, b, diff, width, height, changed } = pixelDiff(readPng(beforePath), after);
  if (!changed || !changedAgain(file, recheck)) return null;

  const { mask, box: d } = changedPixels(diff, width);
  const x = Math.max(0, d.x0 - PAD_X);
  const y = Math.max(0, d.y0 - PAD);
  const box = { x, y, w: Math.min(width, d.x1 + PAD_X + 1) - x, h: Math.min(height, d.y1 + PAD + 1) - y };
  return { file, isNew: false, before: crop(a, box), after: crop(b, box), marks: regions(cropMask(mask, width, box), box.w), width: box.w, height: box.h };
}

const MARK_STYLE = '.m{position:absolute;border:2px solid #ffc800;border-radius:7px;background:rgba(255,200,0,.14);box-shadow:0 0 0 3px rgba(255,200,0,.28)}';
const pct = (v: number, of: number): string => `${((v / of) * 100).toFixed(2)}%`;
const marksHtml = (c: ChangedView): string => c.marks.map((m) =>
  `<b class="m" style="left:${pct(m.x, c.width)};top:${pct(m.y, c.height)};width:${pct(m.w, c.width)};height:${pct(m.h, c.height)}"></b>`).join('');

const PAIR_STYLE = `body{margin:0;font:600 12px/1 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8b949e}
.card{display:inline-grid;gap:18px;padding:12px 14px 22px}.side{grid-auto-flow:column;align-items:start}
figure{margin:0;display:grid;gap:10px}figcaption{display:flex;align-items:center;gap:7px}
i{width:8px;height:8px;border-radius:50%;background:#8b949e}.after i{background:#ffd000}
img{display:block;border-radius:10px;box-shadow:0 0 0 1px rgba(140,149,159,.4),0 8px 24px rgba(31,35,40,.14)}
.shot{position:relative}${MARK_STYLE}`;

const dataUri = (buf: Buffer): string => `data:image/png;base64,${buf.toString('base64')}`;
const panel = (label: string, buf: Buffer, marks = ''): string => `<figure class="${marks ? 'after' : ''}"><figcaption><i></i>${label}</figcaption><div class="shot"><img src="${dataUri(buf)}">${marks}</div></figure>`;
const pairHtml = (c: View): string => `<!doctype html><style>${PAIR_STYLE}</style><div class="card${c.width <= SIDE_BY_SIDE_MAX ? ' side' : ''}">${
  c.isNew ? panel('New view', c.after, ' ') : panel('Before · main', c.before) + panel('After · this PR', c.after, marksHtml(c))}</div>`;

async function drawPairs(changes: View[]): Promise<void> {
  if (changes.length === 0) return;
  const executablePath = process.env['CHROMIUM_PATH'];
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  const page = await browser.newPage({ viewport: { width: 2800, height: 900 } });
  for (const c of changes) {
    await page.setContent(pairHtml(c));
    await page.locator('.card').screenshot({ path: path.join(out, 'pairs', c.file), omitBackground: true });
  }
  await browser.close();
}

function byPage(changes: View[]): Group[] {
  const groups = new Map<string, [View, ...View[]]>();
  for (const c of changes) {
    const { page } = describe(c.file);
    const views = groups.get(page);
    groups.set(page, views ? [...views, c] : [c]);
  }
  return [...groups.entries()];
}

const listed = (items: string[]): string => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1) ?? ''}`);

const SLIDER = `oninput="this.parentNode.style.setProperty('--pos',this.value+'%')"`;
const viewHtml = (c: View): string => c.isNew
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
const page = (heading: string, body: string): string => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(heading)}</title>${PAGE_STYLE}</head>
<body><h1>${escape(heading)}</h1>${body}</body></html>\n`;

function writePages(groups: Group[], headline: string): void {
  const sections = groups.map(([name, views]) => `<section><h2>${escape(name)}</h2>${views.map(viewHtml).join('\n')}</section>`).join('\n');
  const toggle = `<label><input type="checkbox" checked onchange="document.body.classList.toggle('raw',!this.checked)"> Mark changes in yellow</label>`;
  fs.writeFileSync(path.join(out, 'index.html'), page(`${title}: ${headline}`,
    `<p>Drag across each view to slide from main to this PR. ${toggle} · <a href="/">Open the preview</a> · <a href="all.html">All ${shots.length} screenshots</a></p>${sections}`));
  fs.writeFileSync(path.join(out, 'all.html'), page(`${title}: all screenshots`,
    `<main class="all">${shots.map((f) => `<figure><figcaption>${escape(`${describe(f).page}, ${describe(f).variant}`)}</figcaption><a href="full/${f}"><img src="full/${f}" alt="" loading="lazy"></a></figure>`).join('\n')}</main>`));
}

function groupMarkdown([name, [lead, ...rest]]: Group): string[] {
  const also = rest.length ? ` · also changed: ${rest.map((c) => describe(c.file).variant).join('; ')}` : '';
  return ['', `#### ${name}`, `<sub>${escape(describe(lead.file).variant)}${escape(also)}</sub>`, '',
    `<img src="{URL}/_proof/pairs/${lead.file}" alt="${escape(name)}, before and after">`];
}

function commentFor(groups: Group[], changed: number): string {
  const links = `<sub>${escape(title)} · [Open the preview]({URL})${changed ? ' · [Slide between before and after]({URL}/_proof/)' : ''} · [All ${shots.length} screenshots]({URL}/_proof/all.html)</sub>`;
  if (!fs.existsSync(beforeDir)) return [`### No main to compare with`, `Main could not be built with this PR's build command, so all ${shots.length} views are new. See the "Build and shoot main" step for why.`, '', links].join('\n');
  if (changed === 0) return [`### No visible change`, `All ${shots.length} views look the same as on main.`, '', links].join('\n');
  return [`### ${changed} of ${shots.length} views changed`,
    `On ${listed(groups.map(([name]) => name))}. Yellow boxes mark what changed; each page shows one view.`,
    ...groups.flatMap(groupMarkdown), '', links].join('\n');
}

for (const dir of ['full', 'crops', 'pairs']) fs.mkdirSync(path.join(out, dir), { recursive: true });
for (const f of shots) fs.copyFileSync(path.join(afterDir, f), path.join(out, 'full', f));

const changes = shots.filter((f) => !TIMING_DEPENDENT.has(f)).map(compare).filter((v) => v !== null);
for (const c of changes) {
  if (c.isNew) continue;
  fs.writeFileSync(path.join(out, 'crops', `before-${c.file}`), c.before);
  fs.writeFileSync(path.join(out, 'crops', `after-${c.file}`), c.after);
}


const groups = byPage(changes);
await drawPairs(groups.map(([, [lead]]) => lead));
const headline = changes.length ? `${changes.length} of ${shots.length} views changed` : `No visible change in ${shots.length} views`;
writePages(groups, headline);
fs.writeFileSync(path.join(out, 'changes.json'), JSON.stringify(changesManifest(groups, (file) => describe(file).variant)));
fs.writeFileSync(path.resolve(root, commentArg), commentFor(groups, changes.length) + '\n');
console.log(`${headline}; proof page in ${out}, comment in ${commentArg}`);
