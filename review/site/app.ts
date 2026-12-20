import { z } from 'zod/mini';
import type { Card, State } from '../lib/card.ts';
import { inBackground, keyOf, loadCards, atMost, sendAway, type Outcome, type PrRef } from './actions.ts';
import { buildId, isNewBuild } from './update.ts';

document.documentElement.dataset['started'] = 'yes';

const SWIPE = 110;
const TAP = 10;
const UNDO_MS = 4000;
const STATUS: Partial<Record<State, string>> = { ready: 'Ready', waiting: 'Checks running', failing: 'Failing' };
const MARKS = { ok: 'Holds', bad: 'Fails', pair: 'Before and after', new: 'New', note: 'Note' };
type Mark = keyof typeof MARKS;
const ICONS = {
  back: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  merge: 'M5 12.5l4.5 4.5L19 7.5',
  ok: 'M5 12.5l4.5 4.5L19 7.5',
  bad: 'M7 7l10 10M17 7L7 17',
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  open: 'M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4',
};
type IconName = keyof typeof ICONS;
const SVG = 'http://www.w3.org/2000/svg';

interface Slide {
  caption: string;
  mark: Mark;
  src?: string | null;
  pair?: { before: string; after: string };
  phone?: boolean;
  text?: string | null;
  chart?: () => HTMLElement;
}

interface View {
  node: HTMLElement;
  slide: () => Slide;
  step: (x: number) => void;
}

type Body = Record<string, string>;

const outcome = z.object({ ok: z.boolean(), message: z.string(), stale: z.optional(z.boolean()) });
const vapid = z.object({ key: z.string() });

function buzz(ms: number): void {
  if ('vibrate' in navigator) navigator.vibrate(ms);
}

function find<T extends Element>(root: ParentNode, selector: string, kind: abstract new () => T): T {
  const node = root.querySelector(selector);
  if (node instanceof kind) return node;
  throw new Error(`index.html has no ${selector}.`);
}

const feedEl = find(document, '#feed', HTMLElement);
const dialog = find(document, '#send-back', HTMLDialogElement);
const reasonEl = find(document, '#reason', HTMLTextAreaElement);
const aboutEl = find(dialog, '.about', HTMLElement);
const toast = find(document, '#toast', HTMLElement);
const zoomEl = find(document, '#zoom', HTMLDialogElement);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, children: (Node | string)[] = []): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

function pill(kind: 'primary' | 'back', label: string, disabled = false): HTMLButtonElement {
  return el('button', { type: 'button', className: `pill ${kind}`, disabled }, [icon(kind === 'primary' ? 'merge' : 'back'), label]);
}

function slidesOf(pr: Card): Slide[] {
  const clips = pr.criteria.map((c): Slide => ({ caption: c.title ?? '', mark: c.ok ? 'ok' : 'bad', src: c.clip, phone: c.phone, text: c.error }));
  const shots = pr.shots.map((s): Slide => {
    const caption = `${s.page}, ${s.variant}`;
    return s.before ? { caption, mark: 'pair', pair: { before: s.before, after: s.after } } : { caption, mark: 'new', src: s.after };
  });
  const notes = pr.problems.map((p): Slide => ({ caption: 'The proof has a problem', mark: 'bad', text: p }));
  if (pr.state === 'waiting' && pr.preview && pr.criteria.length === 0) notes.push({ caption: 'Clips are still recording', mark: 'note', text: 'The clips show up here once CI has recorded them.' });
  const evidence: Slide = { caption: pr.none ? 'Nothing a visitor sees changes' : 'Checks and size', mark: 'note', chart: () => chartOf(pr) };
  return [...clips, ...shots, ...notes, evidence];
}

const SIZE_LIMIT = 400;
const CHECK_WORD = { pass: 'passed', fail: 'failed', running: 'running' };

const share = (lines: number): string => `${Math.min(100, (lines / SIZE_LIMIT) * 100)}%`;

function bar(label: string, added: number, removed: number): HTMLElement {
  const track = el('div', { className: 'track' }, [el('i', { className: 'add' }), el('i', { className: 'del' })]);
  track.style.setProperty('--add', share(added));
  track.style.setProperty('--del', share(removed));
  return el('div', { className: 'bar', ariaLabel: `${label}: ${added} added, ${removed} removed` }, [el('span', { className: 'what', textContent: label }), track, el('span', { className: 'num', textContent: String(added + removed) })]);
}

function chartOf(pr: Card): HTMLElement {
  const { checks = [], areas = [] } = pr.evidence ?? {};
  const added = areas.reduce((n, a) => n + a.added, 0);
  const removed = areas.reduce((n, a) => n + a.removed, 0);
  const ticks = pr.criteria.map((c) => el('li', { className: c.ok ? 'pass' : 'fail', title: c.title ?? '' }, [icon(c.ok ? 'ok' : 'bad')]));
  const dots = checks.map((c) => el('li', { className: c.state, ariaLabel: `${c.name} ${CHECK_WORD[c.state]}` }, [el('i'), c.name]));
  return el('div', { className: 'chart' }, [
    el('h2', { textContent: 'Checks' }),
    el('ul', { className: 'checks' }, dots.length ? dots : [el('li', { className: 'running' }, [el('i'), 'None yet'])]),
    ...(ticks.length ? [el('h2', { textContent: 'Criteria' }), el('ul', { className: 'ticks' }, ticks)] : []),
    el('h2', { textContent: `Size, of ${SIZE_LIMIT} lines` }),
    bar('Total', added, removed),
    ...areas.map((a) => bar(a.area, a.added, a.removed)),
  ]);
}

interface Shown {
  label: string;
  src: string;
}

const zoomed: { sides: Shown[]; at: number; caption: string } = { sides: [], at: 0, caption: '' };
const flipEl = find(zoomEl, '[data-flip]', HTMLButtonElement);

function showZoomed(): void {
  const { sides, at, caption } = zoomed;
  const side = sides[at];
  if (!side) return;
  const img = find(zoomEl, 'img', HTMLImageElement);
  img.src = side.src;
  img.alt = `${side.label}: ${caption}`;
  find(zoomEl, '.label', HTMLElement).textContent = side.label;
  flipEl.textContent = `Show ${sides[1 - at]?.label.toLowerCase() ?? ''}`;
  flipEl.hidden = sides.length < 2;
}

flipEl.addEventListener('click', () => {
  zoomed.at = 1 - zoomed.at;
  showZoomed();
});

function zoom(sides: Shown[], at: number, caption: string): void {
  Object.assign(zoomed, { sides, at, caption });
  showZoomed();
  zoomEl.showModal();
  zoomEl.scrollTo(0, 0);
}

function shot(sides: Shown[], index: number, caption: string): HTMLButtonElement {
  const side = sides[index] ?? { label: '', src: '' };
  const button = el('button', { type: 'button', className: 'shot', ariaLabel: `${side.label}, enlarge` }, [
    el('span', { className: 'tag', textContent: side.label }),
    el('img', { src: side.src, alt: `${side.label}: ${caption}`, draggable: false, decoding: 'async' }),
  ]);
  button.addEventListener('click', () => zoom(sides, index, caption));
  return button;
}

function slideNode(slide: Slide): HTMLElement {
  if (slide.chart) return slide.chart();
  if (slide.pair) {
    const sides = [{ label: 'Before', src: slide.pair.before }, { label: 'After', src: slide.pair.after }];
    return el('div', { className: 'pair' }, [shot(sides, 0, slide.caption), shot(sides, 1, slide.caption)]);
  }
  if (slide.src) return el('img', { src: slide.src, alt: slide.caption, draggable: false, decoding: 'async' });
  return el('p', { className: `text ${slide.mark}`, textContent: slide.text ?? '' });
}

function markNode(slide: Slide, n: number, total: number): HTMLSpanElement {
  const kind = slide.mark === 'ok' || slide.mark === 'bad' ? [icon(slide.mark)] : [];
  const where = slide.mark === 'ok' || slide.mark === 'bad' ? ` ${n} of ${total}` : '';
  return el('span', { className: `mark ${slide.mark}` }, [...kind, `${MARKS[slide.mark]}${where}`]);
}

function navButton(kind: 'prev' | 'next', label: string, onClick: () => void): HTMLButtonElement {
  const button = el('button', { type: 'button', className: `nav ${kind}`, ariaLabel: label }, [icon(kind)]);
  button.addEventListener('click', onClick);
  return button;
}

function stepper(slides: Slide[]): { bars: HTMLDivElement; proof: HTMLDivElement; slide: () => Slide; step: (x: number) => void } {
  const bars = slides.map(() => el('span'));
  const views = slides.map(slideNode);
  const frame = el('div', { className: 'frame' });
  const counter = el('span', { className: 'counter', ariaHidden: 'true' });
  const caption = el('div', { className: 'caption' });
  const criteria = slides.filter((s) => s.mark === 'ok' || s.mark === 'bad').length;
  let at = 0;
  const show = (i: number): void => {
    at = (i + slides.length) % slides.length;
    const slide = slides[at];
    const view = views[at];
    if (!slide || !view) return;
    bars.forEach((b, n) => b.classList.toggle('on', n <= at));
    frame.replaceChildren(view);
    media.classList.toggle('paired', Boolean(slide.pair));
    counter.textContent = `${at + 1} / ${slides.length}`;
    caption.replaceChildren(markNode(slide, Math.min(at + 1, criteria), criteria), el('p', { textContent: slide.caption }));
  };
  const move = (by: number): void => {
    show(at + by);
    buzz(4);
  };
  const many = slides.length > 1;
  const media = el('div', { className: `media${many ? ' many' : ''}` }, [
    frame,
    ...(many ? [counter, navButton('prev', 'Previous proof', () => move(-1)), navButton('next', 'Next proof', () => move(1))] : []),
  ]);
  show(0);
  const step = (x: number): void => {
    if (!many) return;
    const box = media.getBoundingClientRect();
    move(x - box.left < box.width / 3 ? -1 : 1);
  };
  const current = (): Slide => slides[at] ?? { caption: '', mark: 'note' };
  return { bars: el('div', { className: 'bars', hidden: !many }, bars), proof: el('div', { className: 'proof' }, [media, caption]), slide: current, step };
}

const verb = (pr: Card): string => (pr.onto ? 'Approve' : 'Merge');

function statusOf(pr: Card): string {
  const status = STATUS[pr.state] ?? pr.state;
  return pr.stack ? `${status} · ${pr.stack.at} of ${pr.stack.of} in a stack` : status;
}

function card(pr: Card, index: number, total: number): HTMLElement {
  const repo = el('a', { className: 'repo', href: pr.url, target: '_blank', rel: 'noopener', textContent: `${pr.repo.split('/')[1]} #${pr.number}` });
  const preview = pr.preview ? [el('a', { href: pr.preview, target: '_blank', rel: 'noopener', className: 'open', ariaLabel: 'Open the preview' }, [icon('open')])] : [];
  const mergeBtn = pill('primary', pr.state === 'ready' ? verb(pr) : 'Not ready', pr.state !== 'ready');
  const backBtn = pill('back', 'Send back');
  const node = el('article', { className: 'card', ariaLabel: pr.title });
  node.dataset['state'] = pr.state;
  const { bars, proof, slide, step } = stepper(slidesOf(pr));
  const view: View = { node, slide, step };
  node.append(
    el('div', { className: 'sheet' }, [
      el('header', { className: 'top' }, [
        bars,
        el('div', { className: 'meta' }, [repo, el('span', { className: 'count', textContent: `${index + 1} of ${total}` }), ...preview]),
      ]),
      el('div', { className: 'heading' }, [
        el('p', { className: 'status', textContent: statusOf(pr) }),
        el('h1', { textContent: pr.title }),
      ]),
      proof,
      el('div', { className: 'stamp', ariaHidden: 'true' }),
    ]),
    el('div', { className: 'actions' }, [backBtn, mergeBtn]),
  );
  mergeBtn.addEventListener('click', () => approve(node, pr));
  backBtn.addEventListener('click', () => reject(view, pr));
  swipeable(view, pr);
  return node;
}

function hint(node: HTMLElement, dx: number, pr: Card): void {
  const right = pr.state === 'ready' ? 'merge' : 'blocked';
  const side = dx > 0 ? right : 'back';
  const past = Math.abs(dx) > SWIPE;
  if (past && !node.classList.contains('armed')) buzz(10);
  node.classList.toggle('armed', past);
  node.dataset['hint'] = side;
  find(node, '.stamp', HTMLElement).textContent = { merge: verb(pr), back: 'Send back', blocked: 'Not ready' }[side];
  node.style.setProperty('--hint', String(Math.min(Math.abs(dx) / SWIPE, 1)));
  find(node, '.sheet', HTMLElement).style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`;
}

function reset(node: HTMLElement): void {
  node.classList.remove('dragging', 'armed');
  find(node, '.sheet', HTMLElement).style.transform = '';
  node.style.setProperty('--hint', '0');
}

function fling(node: HTMLElement, direction: number): void {
  find(node, '.sheet', HTMLElement).style.transform = direction ? `translateX(${direction * 120}%) rotate(${direction * 12}deg)` : '';
}

const within = (e: Event, selector: string): boolean => e.target instanceof Element && Boolean(e.target.closest(selector));

function tap(picture: HTMLElement | null, otherwise: () => void): void {
  if (picture) picture.click();
  else otherwise();
}

function swipeable(view: View, pr: Card): void {
  const { node, step } = view;
  let start: { x: number; y: number; media: boolean; shot: HTMLElement | null } | null = null;
  node.addEventListener('pointerdown', (e) => {
    if (within(e, 'button:not(.shot), a')) return;
    const picture = e.target instanceof Element ? e.target.closest<HTMLElement>('.shot') : null;
    start = { x: e.clientX, y: e.clientY, media: within(e, '.media'), shot: picture };
    node.setPointerCapture(e.pointerId);
  });
  node.addEventListener('pointermove', (e) => {
    if (!start || Math.abs(e.clientX - start.x) < Math.abs(e.clientY - start.y)) return;
    node.classList.add('dragging');
    hint(node, e.clientX - start.x, pr);
  });
  const end = (e: PointerEvent): void => {
    const dx = start ? e.clientX - start.x : 0;
    const tapped = start?.media && Math.hypot(dx, e.clientY - start.y) < TAP;
    const picture = start?.shot ?? null;
    start = null;
    reset(node);
    if (tapped) tap(picture, () => step(e.clientX));
    if (dx > SWIPE && pr.state === 'ready') approve(node, pr);
    if (dx < -SWIPE) reject(view, pr);
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', () => { start = null; reset(node); });
}

let toastTimer = 0;

function say(text: string, undo?: (() => void) | null, ms = UNDO_MS): void {
  clearTimeout(toastTimer);
  find(toast, 'span', HTMLElement).textContent = text;
  const old = find(toast, 'button', HTMLButtonElement);
  const button = old.cloneNode(true);
  if (!(button instanceof HTMLButtonElement)) return;
  old.replaceWith(button);
  button.hidden = !undo;
  if (undo) button.addEventListener('click', undo, { once: true });
  toast.hidden = false;
  if (!undo) toastTimer = setTimeout(() => { toast.hidden = true; }, ms);
}

async function postJson(url: string, body: object): Promise<Outcome> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const answer: unknown = await response.json().catch(() => null);
  return outcome.safeParse(answer).data ?? { ok: false, message: `The server answered ${response.status}` };
}

const post = (pr: PrRef, body: Body): Promise<Outcome> => postJson(`/api/prs/${pr.number}`, { ...body, repo: pr.repo });

const pending = new Set<string>();

function setAside(node: HTMLElement): () => void {
  const place = { parent: node.parentNode, next: node.nextSibling };
  node.remove();
  emptyCheck();
  return () => {
    feedEl.querySelector('.empty')?.remove();
    place.parent?.insertBefore(node, place.next?.isConnected ? place.next : null);
    fling(node, 0);
    node.scrollIntoView({ block: 'start' });
  };
}

function report(result: Outcome): void {
  say(result.message, null, result.ok ? UNDO_MS : 3 * UNDO_MS);
  if (result.ok) buzz(15);
}

const background = (pr: PrRef, body: Body, bringBack: () => void): Promise<Outcome> => inBackground({ pr, body, bringBack }, { post, say: report, pending, reload: () => void load() });

function approve(node: HTMLElement, pr: Card): void {
  const doing = `${pr.onto ? 'Approving' : 'Merging'} ${pr.repo.split('/')[1]} #${pr.number}`;
  let bringBack: (() => void) | null = null;
  fling(node, 1);
  pending.add(keyOf(pr));
  const aside = setTimeout(() => { bringBack = setAside(node); }, 250);
  const timer = setTimeout(() => {
    say(doing);
    void background(pr, { action: 'merge', sha: pr.sha }, () => bringBack?.());
  }, UNDO_MS);
  say(doing, () => {
    clearTimeout(aside);
    clearTimeout(timer);
    pending.delete(keyOf(pr));
    if (bringBack) bringBack();
    else fling(node, 0);
    toast.hidden = true;
  });
}

function about(slide: Slide): string {
  return `About "${slide.caption}" (${MARKS[slide.mark].toLowerCase()}):\n`;
}

function showAbout(slide: Slide): void {
  const thumb = slide.src ?? slide.pair?.after;
  aboutEl.classList.toggle('textonly', !thumb);
  find(aboutEl, '.thumb', HTMLElement).replaceChildren(...(thumb ? [el('img', { src: thumb, alt: '' })] : []));
  find(aboutEl, '.kind', HTMLElement).textContent = MARKS[slide.mark];
  find(aboutEl, 'b', HTMLElement).textContent = slide.caption;
}

function reject({ node, slide: current }: View, pr: Card): void {
  const slide = current();
  fling(node, -0.2);
  showAbout(slide);
  reasonEl.value = '';
  dialog.returnValue = '';
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'send') {
      fling(node, 0);
      return;
    }
    const reason = reasonEl.value.trim() ? about(slide) + reasonEl.value : '';
    fling(node, -1);
    say(`Sending ${pr.repo.split('/')[1]} #${pr.number} back`);
    sendAway(() => setAside(node), (bringBack) => background(pr, { action: 'sendback', reason }, bringBack));
  }, { once: true });
  dialog.showModal();
  reasonEl.focus();
}

function message(title: string, text: string): HTMLDivElement {
  return el('div', { className: 'empty' }, [el('h2', { textContent: title }), el('p', { textContent: text })]);
}

function emptyCheck(): void {
  if (!feedEl.querySelector('.card')) feedEl.replaceChildren(message('All clear', 'Nothing left to review. Your phone buzzes when the next PR is ready.'));
}

async function subscribe(registration: ServiceWorkerRegistration): Promise<Outcome> {
  const response = await fetch('/api/push');
  if (!response.ok) return { ok: false, message: 'Notifications are not set up yet.' };
  const { key } = vapid.parse(await response.json());
  const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return postJson('/api/push', sub.toJSON());
}

function askCard(registration: ServiceWorkerRegistration): HTMLElement {
  const yes = el('button', { type: 'button', className: 'pill primary', textContent: 'Turn on' });
  const no = el('button', { type: 'button', className: 'pill', textContent: 'Not now' });
  const ask = message('Know when to swipe', 'Get a notification on this phone when a PR is ready to review.');
  ask.append(el('div', { className: 'row' }, [no, yes]));
  const node = el('article', { className: 'card ask' }, [ask]);
  const close = () => { node.remove(); emptyCheck(); };
  no.addEventListener('click', () => { localStorage.setItem('push', 'no'); close(); });
  yes.addEventListener('click', async () => {
    const allowed = (await Notification.requestPermission()) === 'granted';
    say(allowed ? (await subscribe(registration)).message : 'Notifications are blocked for this site.');
    close();
  });
  return node;
}

async function notifications(): Promise<HTMLElement | null> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const registration = await navigator.serviceWorker.register('/sw.js');
  if (Notification.permission === 'granted') {
    if (!(await registration.pushManager.getSubscription())) await subscribe(registration);
    return null;
  }
  return Notification.permission === 'default' && localStorage.getItem('push') !== 'no' ? askCard(registration) : null;
}

function showProgress(done: number, total: number): void {
  const note = feedEl.querySelector('.skeleton .loading');
  if (note) note.textContent = total === 0 ? 'No open PRs' : `Loaded ${done} of ${total} PRs`;
}

function failedText(status: number): string {
  return status ? `GitHub or the login answered ${status}. Reopen the app to try again.` : 'The connection failed or took too long. Reopen the app to try again.';
}

const ASK_WAIT_MS = 3000;

async function load(): Promise<void> {
  const [{ status, cards: prs, missing }, ask] = await Promise.all([loadCards((url, init) => fetch(url, init), showProgress), atMost(notifications(), ASK_WAIT_MS)]);
  if (!prs) {
    feedEl.replaceChildren(message('Could not load the PRs', failedText(status)));
    return;
  }
  const open = prs.filter((pr) => !pending.has(keyOf(pr)));
  const gap = missing ? [message(`${missing} PR${missing === 1 ? '' : 's'} did not load`, 'GitHub took too long or answered with an error. Reopen the app to try again.')] : [];
  feedEl.replaceChildren(...(ask ? [ask] : []), ...open.map((pr, i) => card(pr, i, open.length)), ...gap);
  emptyCheck();
}

const build = (): Promise<string | null> => buildId((file, init) => fetch(file, init)).catch(() => null);
const running = build();

async function resume(): Promise<void> {
  if (isNewBuild(await running, await build())) {
    location.reload();
    return;
  }
  if (toast.hidden) await load();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void resume();
});
void load();
