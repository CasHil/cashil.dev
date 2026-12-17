// Plays each acceptance criterion of a PR on a running site and records it as
// a short clip.
//
//   node proof/record.mjs <base-url> <pr-body-file> <out-dir>
//
// Writes <out-dir>/<n>.gif per criterion that ran, and <out-dir>/results.json:
// { warnings, criteria: [{ n, title, path, options, steps, ok, error, clip }] }.
// results.json is the contract with whatever shows the clips (the PR comment
// now, a review page later). Exits 0 even when a criterion fails: the caller
// decides, after it has posted the clips.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { chromium } from 'playwright';
import { parseCriteria } from './criteria.mjs';

const [base, bodyFile, outArg = 'proof-clips'] = process.argv.slice(2);
if (!base || !bodyFile) {
  console.error('Usage: node proof/record.mjs <base-url> <pr-body-file> <out-dir>');
  process.exit(2);
}
const out = path.resolve(outArg);
fs.mkdirSync(out, { recursive: true });

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
const STEP_PAUSE = 500;
const TIMEOUT = 5000;

// A dot that follows the mouse, so a clip shows where the visitor clicks.
const CURSOR = `
  addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div');
    dot.style.cssText = 'position:fixed;z-index:2147483647;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;' +
      'background:rgba(220,38,38,.55);border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.4);pointer-events:none;left:-40px;top:-40px;transition:transform .12s';
    document.body.appendChild(dot);
    addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', () => { dot.style.transform = 'scale(.6)'; }, true);
    addEventListener('mouseup', () => { dot.style.transform = ''; }, true);
  });`;

// The element a visitor means by some text: a button or link with that name
// first, then a form field with that label, then any text.
async function find(page, text) {
  for (const locator of [
    page.getByRole('button', { name: text }),
    page.getByRole('link', { name: text }),
    page.getByLabel(text),
    page.getByText(text),
  ]) {
    const visible = locator.filter({ visible: true });
    if ((await visible.count()) > 0) return visible.first();
  }
  throw new Error(`Nothing on the page says "${text}".`);
}

async function moveTo(page, locator) {
  await locator.scrollIntoViewIfNeeded({ timeout: TIMEOUT });
  const box = await locator.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 15 });
}

// Outline what a "see" step found, briefly, so the clip shows it.
async function mark(locator) {
  await locator.evaluate((el) => {
    const old = el.style.outline;
    el.style.outline = '3px solid rgba(22,163,74,.9)';
    el.style.outlineOffset = '3px';
    setTimeout(() => { el.style.outline = old; }, 900);
  });
}

async function run(page, step, origin) {
  const [a, b] = step.args;
  switch (step.verb) {
    case 'go to':
      return page.goto(new URL(a, origin).href, { waitUntil: 'networkidle' });
    case 'click': {
      const el = await find(page, a);
      await moveTo(page, el);
      return el.click({ timeout: TIMEOUT });
    }
    case 'hover': {
      const el = await find(page, a);
      await moveTo(page, el);
      return el.hover({ timeout: TIMEOUT });
    }
    case 'type': {
      const el = await find(page, b);
      await moveTo(page, el);
      await el.click({ timeout: TIMEOUT });
      return el.pressSequentially(a, { delay: 60 });
    }
    case 'press':
      return page.keyboard.press(a);
    case 'scroll to':
      return (await find(page, a)).scrollIntoViewIfNeeded({ timeout: TIMEOUT });
    case 'see': {
      const el = page.getByText(a).filter({ visible: true }).first();
      await el.waitFor({ state: 'visible', timeout: TIMEOUT }).catch(() => {
        throw new Error(`Expected to see "${a}", but it isn't on the page.`);
      });
      await el.scrollIntoViewIfNeeded();
      return mark(el);
    }
    case 'not see': {
      const el = page.getByText(a).filter({ visible: true });
      await page.waitForTimeout(300);
      if ((await el.count()) > 0) throw new Error(`Expected not to see "${a}", but it is on the page.`);
      return;
    }
    case 'wait':
      return page.waitForTimeout(a);
  }
}

// The clip starts once the page has loaded, at 12 frames a second and 720 px
// wide (phones at their own width): small enough to load inline in a comment.
function toGif(video, start, gif, width) {
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-ss', start.toFixed(2), '-i', video,
    '-vf', `fps=12,scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`,
    gif,
  ]);
}

const { criteria, warnings } = parseCriteria(fs.readFileSync(bodyFile, 'utf8'));
// CHROMIUM_PATH: use a browser that is already installed (local runs).
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const results = [];

for (const [i, c] of criteria.entries()) {
  const n = i + 1;
  const result = { n, title: c.title, path: c.path, options: c.options, steps: c.steps.map((s) => s.source), ok: false, error: c.error, clip: null };
  results.push(result);
  if (c.error) {
    console.log(`${n}. ${c.title}: ${c.error}`);
    continue;
  }

  const viewport = c.options.phone ? PHONE : DESKTOP;
  const videoDir = fs.mkdtempSync(path.join(out, '.video-'));
  const context = await browser.newContext({
    viewport,
    isMobile: !!c.options.phone,
    hasTouch: !!c.options.phone,
    locale: c.options.nl ? 'nl-NL' : 'en-GB',
    colorScheme: c.options.dark ? 'dark' : 'light',
    recordVideo: { dir: videoDir, size: viewport },
  });
  const opened = Date.now();
  const settings = { lang: c.options.nl ? 'nl' : 'en', theme: c.options.dark ? 'dark' : 'light' };
  await context.addInitScript((s) => {
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
  }, settings);
  await context.addInitScript(CURSOR);
  const page = await context.newPage();
  let start = 0;

  try {
    await page.goto(new URL(c.path, base).href, { waitUntil: 'networkidle' });
    start = Math.max(0, (Date.now() - opened) / 1000 - 0.2);
    await page.waitForTimeout(STEP_PAUSE);
    for (const step of c.steps) {
      try {
        await run(page, step, base);
      } catch (e) {
        const first = e.message.split('\n')[0];
        throw new Error(first.startsWith('Expected') ? first : `Step ${step.source}: ${first}`);
      }
      await page.waitForTimeout(STEP_PAUSE);
    }
    await page.waitForTimeout(STEP_PAUSE);
    result.ok = true;
  } catch (e) {
    result.error = e.message;
    await page.waitForTimeout(STEP_PAUSE);
  }

  const video = await page.video().path();
  await context.close();
  try {
    const clip = `${n}.gif`;
    toGif(video, start, path.join(out, clip), Math.min(viewport.width, 720));
    result.clip = clip;
  } catch (e) {
    console.error(`${n}. Could not make the clip: ${e.message}`);
  }
  fs.rmSync(videoDir, { recursive: true, force: true });
  console.log(`${n}. ${c.title}: ${result.ok ? 'holds' : result.error}`);
}

await browser.close();
for (const w of warnings) console.log(`::warning title=Proof criteria::${w}`);
fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ warnings, criteria: results }, null, 2));
