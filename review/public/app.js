import { inBackground, keyOf, loadCards, within, sendAway } from './actions.js?v=4';
import { buildId, isNewBuild } from './update.js?v=4';

document.documentElement.dataset.started = 'yes';

const SWIPE = 110;
const TAP = 10;
const UNDO_MS = 4000;
const STATUS = { ready: 'Ready to merge', waiting: 'Checks still running', failing: 'Checks failing, merge is locked' };
const MARKS = { ok: 'Holds', bad: 'Fails', before: 'Before', after: 'After', new: 'New', note: 'Note' };
const ICONS = {
  back: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  merge: 'M5 12.5l4.5 4.5L19 7.5',
  ok: 'M5 12.5l4.5 4.5L19 7.5',
  bad: 'M7 7l10 10M17 7L7 17',
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  open: 'M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4',
};
const SVG = 'http://www.w3.org/2000/svg';
const buzz = (ms) => navigator.vibrate?.(ms);

const feedEl = document.querySelector('#feed');
const dialog = document.querySelector('#send-back');
const reasonEl = document.querySelector('#reason');
const aboutEl = dialog.querySelector('.about');
const toast = document.querySelector('#toast');

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

function pill(kind, label, disabled = false) {
  return el('button', { type: 'button', className: `pill ${kind}`, disabled }, [icon(kind === 'primary' ? 'merge' : 'back'), label]);
}

function slidesOf(pr) {
  const clips = pr.criteria.map((c) => ({ caption: c.title, mark: c.ok ? 'ok' : 'bad', src: c.clip, phone: c.phone, text: c.error }));
  const shots = pr.shots.flatMap((s) => [
    ...(s.before ? [{ caption: `${s.page}, ${s.variant}`, mark: 'before', src: s.before }] : []),
    { caption: `${s.page}, ${s.variant}`, mark: s.before ? 'after' : 'new', src: s.after },
  ]);
  const notes = pr.problems.map((p) => ({ caption: 'The proof has a problem', mark: 'bad', text: p }));
  if (pr.none) notes.push({ caption: 'Nothing a visitor sees changes', mark: 'note', text: pr.none });
  if (pr.state === 'waiting' && pr.preview && pr.criteria.length === 0) notes.push({ caption: 'Clips are still recording', mark: 'note', text: 'The clips show up here once CI has recorded them.' });
  const slides = [...clips, ...shots, ...notes];
  return slides.length ? slides : [{ caption: '', mark: 'note', text: pr.summary || pr.title, summary: true }];
}

function slideNode(slide) {
  if (slide.src) return el('img', { src: slide.src, alt: slide.caption, draggable: false, decoding: 'async' });
  return el('p', { className: `text ${slide.mark}`, textContent: slide.text ?? '' });
}

function markNode(slide, n, total) {
  const kind = slide.mark === 'ok' || slide.mark === 'bad' ? [icon(slide.mark)] : [];
  const where = slide.mark === 'ok' || slide.mark === 'bad' ? ` ${n} of ${total}` : '';
  return el('span', { className: `mark ${slide.mark}` }, [...kind, `${MARKS[slide.mark]}${where}`]);
}

function navButton(kind, label, onClick) {
  const button = el('button', { type: 'button', className: `nav ${kind}`, ariaLabel: label }, [icon(kind)]);
  button.addEventListener('click', onClick);
  return button;
}

function stepper(node, slides) {
  const bars = slides.map(() => el('span'));
  const views = slides.map(slideNode);
  const frame = el('div', { className: 'frame' });
  const counter = el('span', { className: 'counter', ariaHidden: 'true' });
  const caption = el('div', { className: 'caption' });
  const criteria = slides.filter((s) => s.mark === 'ok' || s.mark === 'bad').length;
  let at = 0;
  const show = (i) => {
    at = (i + slides.length) % slides.length;
    const slide = slides[at];
    bars.forEach((b, n) => b.classList.toggle('on', n <= at));
    frame.replaceChildren(views[at]);
    counter.textContent = `${at + 1} / ${slides.length}`;
    caption.hidden = Boolean(slide.summary);
    node.classList.toggle('summary-slide', Boolean(slide.summary));
    caption.replaceChildren(markNode(slide, Math.min(at + 1, criteria), criteria), el('p', { textContent: slide.caption }));
  };
  const move = (by) => {
    show(at + by);
    buzz(4);
  };
  const many = slides.length > 1;
  const media = el('div', { className: `media${many ? ' many' : ''}` }, [
    frame,
    ...(many ? [counter, navButton('prev', 'Previous proof', () => move(-1)), navButton('next', 'Next proof', () => move(1))] : []),
  ]);
  show(0);
  node.slide = () => slides[at];
  node.step = (x) => {
    if (!many) return;
    const box = media.getBoundingClientRect();
    move(x - box.left < box.width / 3 ? -1 : 1);
  };
  return { bars: el('div', { className: 'bars', hidden: !many }, bars), proof: el('div', { className: 'proof' }, [media, caption]) };
}

function statusOf(pr) {
  if (!pr.stack) return STATUS[pr.state] ?? pr.state;
  const label = pr.stack.at > 1 ? 'Merge the PR below first' : STATUS[pr.state] ?? pr.state;
  return `${label}, ${pr.stack.at} of ${pr.stack.of} in a stack`;
}

function card(pr, index, total) {
  const repo = el('a', { className: 'repo', href: pr.url, target: '_blank', rel: 'noopener', textContent: `${pr.repo.split('/')[1]} #${pr.number}` });
  const preview = pr.preview ? [el('a', { href: pr.preview, target: '_blank', rel: 'noopener', className: 'open', ariaLabel: 'Open the preview' }, [icon('open')])] : [];
  const mergeBtn = pill('primary', pr.state === 'ready' ? 'Merge' : 'Not ready', pr.state !== 'ready');
  const backBtn = pill('back', 'Send back');
  const node = el('article', { className: 'card', ariaLabel: pr.title });
  node.dataset.state = pr.state;
  const { bars, proof } = stepper(node, slidesOf(pr));
  node.append(
    el('div', { className: 'sheet' }, [
      el('header', { className: 'top' }, [
        bars,
        el('div', { className: 'meta' }, [repo, el('span', { className: 'count', textContent: `${index + 1} of ${total}` }), ...preview]),
      ]),
      el('div', { className: 'heading' }, [
        el('p', { className: 'status', textContent: statusOf(pr) }),
        el('h1', { textContent: pr.title }),
        el('p', { className: 'summary', textContent: pr.summary, hidden: !pr.summary || pr.summary === pr.title }),
      ]),
      proof,
      el('div', { className: 'stamp', ariaHidden: 'true' }),
    ]),
    el('div', { className: 'actions' }, [backBtn, mergeBtn]),
  );
  mergeBtn.addEventListener('click', () => approve(node, pr));
  backBtn.addEventListener('click', () => reject(node, pr));
  swipeable(node, pr);
  return node;
}

function hint(node, dx, pr) {
  const right = pr.state === 'ready' ? 'merge' : 'blocked';
  const side = dx > 0 ? right : 'back';
  const past = Math.abs(dx) > SWIPE;
  if (past && !node.classList.contains('armed')) buzz(10);
  node.classList.toggle('armed', past);
  node.dataset.hint = side;
  node.querySelector('.stamp').textContent = { merge: 'Merge', back: 'Send back', blocked: 'Not ready' }[side];
  node.style.setProperty('--hint', String(Math.min(Math.abs(dx) / SWIPE, 1)));
  node.querySelector('.sheet').style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`;
}

function reset(node) {
  node.classList.remove('dragging', 'armed');
  node.querySelector('.sheet').style.transform = '';
  node.style.setProperty('--hint', '0');
}

function fling(node, direction) {
  node.querySelector('.sheet').style.transform = direction ? `translateX(${direction * 120}%) rotate(${direction * 12}deg)` : '';
}

function swipeable(node, pr) {
  let start = null;
  node.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    start = { x: e.clientX, y: e.clientY, media: Boolean(e.target.closest('.media')) };
    node.setPointerCapture(e.pointerId);
  });
  node.addEventListener('pointermove', (e) => {
    if (!start || Math.abs(e.clientX - start.x) < Math.abs(e.clientY - start.y)) return;
    node.classList.add('dragging');
    hint(node, e.clientX - start.x, pr);
  });
  const end = (e) => {
    const dx = start ? e.clientX - start.x : 0;
    const tapped = start?.media && Math.hypot(dx, e.clientY - start.y) < TAP;
    start = null;
    reset(node);
    if (tapped) node.step(e.clientX);
    if (dx > SWIPE && pr.state === 'ready') approve(node, pr);
    if (dx < -SWIPE) reject(node, pr);
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', () => { start = null; reset(node); });
}

let toastTimer = 0;

function say(text, undo, ms = UNDO_MS) {
  clearTimeout(toastTimer);
  toast.querySelector('span').textContent = text;
  const old = toast.querySelector('button');
  const button = old.cloneNode(true);
  old.replaceWith(button);
  button.hidden = !undo;
  if (undo) button.addEventListener('click', undo, { once: true });
  toast.hidden = false;
  if (!undo) toastTimer = setTimeout(() => { toast.hidden = true; }, ms);
}

async function post(pr, body, url = `/api/prs/${pr.number}`) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...body, repo: pr.repo }),
  });
  return response.json().catch(() => ({ ok: false, message: `The server answered ${response.status}` }));
}

const pending = new Set();

function setAside(node) {
  const place = { parent: node.parentNode, next: node.nextSibling };
  node.remove();
  emptyCheck();
  return () => {
    feedEl.querySelector('.empty')?.remove();
    place.parent.insertBefore(node, place.next?.isConnected ? place.next : null);
    fling(node, 0);
    node.scrollIntoView({ block: 'start' });
  };
}

function report(result) {
  say(result.message, null, result.ok ? UNDO_MS : 3 * UNDO_MS);
  if (result.ok) buzz(15);
}

const background = (pr, body, bringBack) => inBackground({ pr, body, bringBack }, { post, say: report, pending, reload: () => void load() });

function approve(node, pr) {
  const name = `${pr.repo.split('/')[1]} #${pr.number}`;
  let bringBack = null;
  fling(node, 1);
  pending.add(keyOf(pr));
  const aside = setTimeout(() => { bringBack = setAside(node); }, 250);
  const timer = setTimeout(() => {
    say(`Merging ${name}`);
    void background(pr, { action: 'merge', sha: pr.sha }, () => bringBack?.());
  }, UNDO_MS);
  say(`Merging ${name}`, () => {
    clearTimeout(aside);
    clearTimeout(timer);
    pending.delete(keyOf(pr));
    if (bringBack) bringBack();
    else fling(node, 0);
    toast.hidden = true;
  });
}

function about(slide) {
  return slide.summary ? '' : `About "${slide.caption}" (${MARKS[slide.mark].toLowerCase()}):\n`;
}

function showAbout(slide) {
  aboutEl.hidden = Boolean(slide.summary);
  aboutEl.classList.toggle('textonly', !slide.src);
  aboutEl.querySelector('.thumb').replaceChildren(...(slide.src ? [el('img', { src: slide.src, alt: '' })] : []));
  aboutEl.querySelector('.kind').textContent = MARKS[slide.mark];
  aboutEl.querySelector('b').textContent = slide.caption;
}

function reject(node, pr) {
  const slide = node.slide();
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

function message(title, text) {
  return el('div', { className: 'empty' }, [el('h2', { textContent: title }), el('p', { textContent: text })]);
}

function emptyCheck() {
  if (!feedEl.querySelector('.card')) feedEl.replaceChildren(message('All clear', 'Nothing left to review. Your phone buzzes when the next PR is ready.'));
}

async function subscribe(registration) {
  const response = await fetch('/api/push');
  if (!response.ok) return { ok: false, message: 'Notifications are not set up yet.' };
  const { key } = await response.json();
  const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return post({ number: 'push' }, sub.toJSON(), '/api/push');
}

function askCard(registration) {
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

async function notifications() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const registration = await navigator.serviceWorker.register('/sw.js');
  if (Notification.permission === 'granted') {
    if (!(await registration.pushManager.getSubscription())) await subscribe(registration);
    return null;
  }
  return Notification.permission === 'default' && localStorage.getItem('push') !== 'no' ? askCard(registration) : null;
}

function showProgress(done, total) {
  const note = feedEl.querySelector('.skeleton .loading');
  if (note) note.textContent = total === 0 ? 'No open PRs' : `Loaded ${done} of ${total} PRs`;
}

function failedText(status) {
  return status ? `GitHub or the login answered ${status}. Reopen the app to try again.` : 'The connection failed or took too long. Reopen the app to try again.';
}

const ASK_WAIT_MS = 3000;

async function load() {
  const [{ status, cards: prs, missing }, ask] = await Promise.all([loadCards((url, init) => fetch(url, init), showProgress), within(notifications(), ASK_WAIT_MS)]);
  if (!prs) {
    feedEl.replaceChildren(message('Could not load the PRs', failedText(status)));
    return;
  }
  const open = prs.filter((pr) => !pending.has(keyOf(pr)));
  const gap = missing ? [message(`${missing} PR${missing === 1 ? '' : 's'} did not load`, 'GitHub took too long or answered with an error. Reopen the app to try again.')] : [];
  feedEl.replaceChildren(...(ask ? [ask] : []), ...open.map((pr, i) => card(pr, i, open.length)), ...gap);
  emptyCheck();
}

const build = () => buildId((file, init) => fetch(file, init)).catch(() => null);
const running = build();

async function resume() {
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
