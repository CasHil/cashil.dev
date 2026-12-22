import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium, type Browser, type BrowserContextOptions, type Locator, type Page } from 'playwright';
import { parseCriteria, type Criterion, type Step } from './criteria.ts';
import type { CriterionResult } from './comment.ts';

type Tone = 'ok' | 'fail';

declare global {
  interface Window {
    proofCaption?: (text: string, tone?: Tone) => void;
  }
}

const [baseArg, bodyArg, outArg = 'proof-clips', before] = process.argv.slice(2);
if (!baseArg || !bodyArg) {
  console.error('Usage: node proof/record.ts <base-url> <pr-body-file> <out-dir> [<main-url>]');
  process.exit(2);
}
const base = baseArg;
const bodyFile = bodyArg;
const out = path.resolve(outArg);
fs.mkdirSync(out, { recursive: true });

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
const STEP_PAUSE = 500;
const TIMEOUT = 5000;
const SCROLL_PAUSE = 600;

const CURSOR = `
  addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div');
    dot.style.cssText = 'position:fixed;z-index:2147483647;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;' +
      'background:rgba(220,38,38,.55);border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.4);pointer-events:none;left:-40px;top:-40px;transition:transform .12s';
    document.body.appendChild(dot);
    addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', () => { dot.style.transform = 'scale(.6)'; }, true);
    addEventListener('mouseup', () => { dot.style.transform = ''; }, true);
    const caption = document.createElement('div');
    caption.style.cssText = 'position:fixed;z-index:2147483647;left:50%;top:76px;transform:translate(-50%,-8px);max-width:86vw;padding:9px 16px;border-radius:14px;' +
      'font:600 clamp(15px,1.8vw,24px)/1.3 system-ui,sans-serif;color:#fff;background:rgba(17,24,39,.88);box-shadow:0 6px 20px rgba(0,0,0,.25);opacity:0;transition:opacity .2s,transform .2s;pointer-events:none';
    caption.id = 'proof-caption';
    const style = document.createElement('style');
    style.textContent = '#proof-caption::after{content:attr(data-text)}';
    document.head.appendChild(style);
    document.body.appendChild(caption);
    window.proofCaption = (text, tone) => {
      caption.dataset.text = text;
      caption.style.background = { ok: 'rgba(22,128,61,.92)', fail: 'rgba(185,28,28,.92)' }[tone] || 'rgba(17,24,39,.88)';
      caption.style.opacity = '1';
      caption.style.transform = 'translate(-50%,0)';
    };
  });`;

const say = (page: Page, text: string, tone?: Tone): Promise<void> =>
  page.evaluate(([t, k]) => window.proofCaption?.(t, k), [text, tone] as const).catch(() => undefined);
const spoken = (step: Step): string => step.source.replace(/^(when|then|and)\s+/i, '').replace(/^./, (ch) => ch.toUpperCase());
const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

async function find(page: Page, text: string): Promise<Locator> {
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

async function glide(locator: Locator): Promise<void> {
  await locator.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), undefined, { timeout: TIMEOUT });
  await locator.page().waitForTimeout(SCROLL_PAUSE);
}

async function moveTo(page: Page, locator: Locator): Promise<void> {
  await glide(locator);
  const box = await locator.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 24 });
}

async function mark(locator: Locator): Promise<void> {
  await locator.evaluate((el: HTMLElement) => {
    const old = el.style.outline;
    el.style.outline = '3px solid rgba(22,163,74,.9)';
    el.style.outlineOffset = '3px';
    setTimeout(() => { el.style.outline = old; }, 900);
  });
}

const PICTURE_MARK = 'data-proof-picture';

async function findPicture(page: Page, name: string): Promise<Locator> {
  const found = await page.evaluate(([part, attr]) => {
    for (const old of document.querySelectorAll(`[${attr}]`)) old.removeAttribute(attr);
    const el = [...document.querySelectorAll('body *')].find(
      (candidate) =>
        candidate.checkVisibility({ visibilityProperty: true }) &&
        `${getComputedStyle(candidate).backgroundImage} ${candidate instanceof HTMLImageElement ? candidate.currentSrc : ''}`.includes(part),
    );
    el?.setAttribute(attr, '');
    return Boolean(el);
  }, [name, PICTURE_MARK] as const);
  if (!found) throw new Error(`Expected to see a picture named "${name}", but no visible picture on the page has it in its file name.`);
  return page.locator(`[${PICTURE_MARK}]`).first();
}

async function point(page: Page, text: string): Promise<Locator> {
  const el = await find(page, text);
  await moveTo(page, el);
  return el;
}

async function see(page: Page, text: string): Promise<void> {
  const el = page.getByText(text).filter({ visible: true }).first();
  await el.waitFor({ state: 'visible', timeout: TIMEOUT }).catch(() => {
    throw new Error(`Expected to see "${text}", but it isn't on the page.`);
  });
  await glide(el);
  await mark(el);
}

async function notSee(page: Page, text: string): Promise<void> {
  const el = page.getByText(text).filter({ visible: true });
  await page.waitForTimeout(300);
  if ((await el.count()) > 0) throw new Error(`Expected not to see "${text}", but it is on the page.`);
}

type Action = (page: Page, a: string, b: string, origin: string) => Promise<unknown>;

const ACTIONS: Record<Exclude<Step['verb'], 'wait'>, Action> = {
  'go to': (page, a, _b, origin) => page.goto(new URL(a, origin).href, { waitUntil: 'networkidle' }),
  click: async (page, a) => (await point(page, a)).click({ timeout: TIMEOUT }),
  hover: async (page, a) => (await point(page, a)).hover({ timeout: TIMEOUT }),
  type: async (page, a, b) => {
    const el = await point(page, b);
    await el.click({ timeout: TIMEOUT });
    return el.pressSequentially(a, { delay: 60 });
  },
  press: (page, a) => page.keyboard.press(a),
  'scroll to': async (page, a) => glide(await find(page, a)),
  see,
  'see picture': async (page, a) => {
    const el = await findPicture(page, a);
    await glide(el);
    return mark(el);
  },
  'not see': notSee,
};

async function run(page: Page, step: Step, origin: string): Promise<unknown> {
  if (step.verb === 'wait') return page.waitForTimeout(step.args[0]);
  const [a = '', b = ''] = step.args;
  return ACTIONS[step.verb](page, a, b, origin);
}

function contextOptions(c: Criterion): BrowserContextOptions & { viewport: { width: number; height: number } } {
  const phone = c.options.phone === true;
  return {
    viewport: phone ? PHONE : DESKTOP,
    isMobile: phone,
    hasTouch: phone,
    locale: c.options.nl ? 'nl-NL' : 'en-GB',
    colorScheme: c.options.dark ? 'dark' : 'light',
    permissions: ['clipboard-read', 'clipboard-write'],
  };
}

function storeSettings(settings: Record<string, string>): void {
  for (const [k, v] of Object.entries(settings)) localStorage.setItem(k, v);
}

const settingsFor = (c: Criterion): Record<string, string> => ({ lang: c.options.nl ? 'nl' : 'en', theme: c.options.dark ? 'dark' : 'light' });

async function holdsOn(browser: Browser, origin: string, c: Criterion): Promise<boolean> {
  const context = await browser.newContext(contextOptions(c));
  await context.addInitScript(storeSettings, settingsFor(c));
  const page = await context.newPage();
  try {
    await page.goto(new URL(c.path ?? '/', origin).href, { waitUntil: 'load' });
    for (const step of c.steps) await run(page, step, origin);
    return true;
  } catch {
    return false;
  } finally {
    await context.close();
  }
}

async function failIfAlreadyOnMain(browser: Browser, result: CriterionResult, c: Criterion): Promise<void> {
  if (!before || !result.ok || c.options.kept) return;
  if (!(await holdsOn(browser, before, c))) return;
  result.ok = false;
  result.error =
    `Already holds on main (${before}), so it doesn't show this change. ` +
    'Write the criterion before the code, from what should be new, and watch it fail first. ' +
    'If it guards behaviour that must keep working, add "kept" to its page options.';
}

function toGif(video: string, start: number, gif: string, width: number): void {
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-ss', start.toFixed(2), '-i', video,
    '-vf', `fps=12,scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`,
    gif,
  ]);
}

async function playStep(page: Page, step: Step): Promise<void> {
  try {
    await say(page, spoken(step));
    await run(page, step, base);
  } catch (e) {
    const first = messageOf(e).split('\n')[0] ?? '';
    throw new Error(first.startsWith('Expected') ? first : `Step ${step.source}: ${first}`, { cause: e });
  }
  await page.waitForTimeout(STEP_PAUSE);
}

async function play(page: Page, c: Criterion, result: CriterionResult, opened: number): Promise<number> {
  let start = 0;
  try {
    await page.goto(new URL(c.path ?? '/', base).href, { waitUntil: 'networkidle' });
    start = Math.max(0, (Date.now() - opened) / 1000 - 0.2);
    await page.waitForTimeout(STEP_PAUSE);
    for (const step of c.steps) await playStep(page, step);
    result.ok = true;
    await say(page, `✓ ${c.title}`, 'ok');
  } catch (e) {
    result.error = messageOf(e);
    await say(page, `✗ ${result.error}`, 'fail');
  }
  await page.waitForTimeout(STEP_PAUSE * 2);
  return start;
}

interface Footage {
  video: string;
  start: number;
  width: number;
}

function makeClip(n: number, { video, start, width }: Footage, result: CriterionResult): void {
  try {
    const clip = `${n}.gif`;
    toGif(video, start, path.join(out, clip), Math.min(width, 720));
    result.clip = clip;
  } catch (e) {
    console.error(`${n}. Could not make the clip: ${messageOf(e)}`);
  }
}

async function record(browser: Browser, c: Criterion, n: number): Promise<CriterionResult> {
  const result: CriterionResult = { n, title: c.title, path: c.path, options: c.options, steps: c.steps.map((s) => s.source), ok: false, error: c.error, clip: null };
  if (c.error) {
    console.log(`${n}. ${c.title}: ${c.error}`);
    return result;
  }
  const { viewport } = contextOptions(c);
  const videoDir = fs.mkdtempSync(path.join(out, '.video-'));
  const context = await browser.newContext({ ...contextOptions(c), recordVideo: { dir: videoDir, size: viewport } });
  const opened = Date.now();
  await context.addInitScript(storeSettings, settingsFor(c));
  await context.addInitScript(CURSOR);
  const page = await context.newPage();
  const start = await play(page, c, result, opened);
  const video = await page.video()?.path();
  await context.close();
  if (video) makeClip(n, { video, start, width: viewport.width }, result);
  fs.rmSync(videoDir, { recursive: true, force: true });
  await failIfAlreadyOnMain(browser, result, c);
  console.log(`${n}. ${c.title}: ${result.ok ? 'holds' : result.error}`);
  return result;
}

const { criteria, problems, none } = parseCriteria(fs.readFileSync(bodyFile, 'utf8'));
const chromiumPath = process.env['CHROMIUM_PATH'];
const results: CriterionResult[] = [];
if (criteria.length) {
  const browser = await chromium.launch(chromiumPath ? { executablePath: chromiumPath } : {});
  for (const [i, c] of criteria.entries()) results.push(await record(browser, c, i + 1));
  await browser.close();
}
for (const p of problems) console.log(`::error title=Proof criteria::${p}`);
fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ problems, none, criteria: results }, null, 2));
