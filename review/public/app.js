const SWIPE = 110;
const TAP = 10;
const UNDO_MS = 4000;
const LABELS = { ready: 'Ready', waiting: 'Checks running', failing: 'Failing' };
const ICONS = {
  back: 'M6 6l12 12M18 6L6 18',
  merge: 'M5 12.5l4.5 4.5L19 7.5',
  open: 'M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0',
  done: 'M4 12.5l5 5L20 6.5',
};
const SVG = 'http://www.w3.org/2000/svg';
const buzz = (ms) => navigator.vibrate?.(ms);

const feedEl = document.querySelector('#feed');
const dialog = document.querySelector('#send-back');
const reasonEl = document.querySelector('#reason');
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

function roundButton(kind, label, disabled = false) {
  return el('button', { type: 'button', className: `round ${kind}`, disabled, ariaLabel: label }, [
    el('span', { className: 'disc' }, [icon(kind)]),
    el('span', { className: 'label', textContent: label }),
  ]);
}

function slidesOf(pr) {
  const clips = pr.criteria.map((c) => ({ caption: `${c.n}. ${c.title}`, mark: c.ok ? 'ok' : 'bad', src: c.clip, phone: c.phone, text: c.error }));
  const shots = pr.shots.flatMap((s) => [
    ...(s.before ? [{ caption: `${s.page}, ${s.variant}`, mark: 'before', src: s.before }] : []),
    { caption: `${s.page}, ${s.variant}`, mark: s.before ? 'after' : 'new', src: s.after },
  ]);
  const notes = pr.problems.map((p) => ({ caption: 'Proof problem', mark: 'bad', text: p }));
  if (pr.none) notes.push({ caption: 'Nothing visible changes', mark: 'note', text: pr.none });
  if (pr.state === 'waiting' && pr.preview && pr.criteria.length === 0) notes.push({ caption: 'Clips are still recording', mark: 'note', text: pr.summary });
  const slides = [...clips, ...shots, ...notes];
  return slides.length ? slides : [{ caption: 'Summary', mark: 'note', text: pr.summary || pr.title, summary: true }];
}

function slideNode(slide) {
  if (slide.src) return el('img', { src: slide.src, alt: slide.caption, className: slide.phone ? 'phone' : '', draggable: false });
  return el('p', { className: `text ${slide.mark}`, textContent: slide.text ?? '' });
}

function stepper(node, slides) {
  const bars = slides.map(() => el('span'));
  const content = el('div', { className: 'content' });
  const caption = el('p', { className: 'caption' });
  let at = 0;
  const show = (i) => {
    at = Math.max(0, Math.min(slides.length - 1, i));
    const slide = slides[at];
    bars.forEach((b, n) => b.classList.toggle('on', n <= at));
    content.replaceChildren(slideNode(slide));
    content.style.setProperty('--shot', slide.src ? `url("${slide.src}")` : 'none');
    caption.className = `caption ${slide.mark}`;
    caption.textContent = slide.caption;
    node.classList.toggle('summary-slide', Boolean(slide.summary));
    node.classList.toggle('text-slide', !slide.src);
  };
  show(0);
  node.step = (x) => {
    const before = at;
    show(x < node.clientWidth / 3 ? at - 1 : at + 1);
    if (at !== before) buzz(4);
  };
  return el('div', { className: 'media' }, [
    el('div', { className: 'bars', hidden: slides.length < 2 }, bars),
    content,
    el('div', { className: 'scrim' }, [caption]),
  ]);
}

function card(pr, index, total) {
  const repo = el('a', { className: 'repo', href: pr.url, target: '_blank', rel: 'noopener', textContent: `${pr.repo.split('/')[1]} #${pr.number}` });
  const preview = pr.preview ? [el('a', { href: pr.preview, target: '_blank', rel: 'noopener', className: 'open', ariaLabel: 'Open the preview' }, [icon('open')])] : [];
  const mergeBtn = roundButton('merge', pr.state === 'ready' ? 'Merge' : 'Not ready', pr.state !== 'ready');
  const backBtn = roundButton('back', 'Send back');
  const node = el('article', { className: 'card' });
  node.dataset.state = pr.state;
  node.append(
    el('div', { className: 'sheet' }, [
      stepper(node, slidesOf(pr)),
      el('div', { className: 'info' }, [
        el('div', { className: 'meta' }, [
          el('span', { className: 'pill', textContent: LABELS[pr.state] ?? pr.state }),
          repo,
          el('span', { className: 'count', textContent: `${index + 1} of ${total}` }),
          ...preview,
        ]),
        el('h1', { textContent: pr.title }),
        el('p', { className: 'summary', textContent: pr.summary }),
      ]),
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
  const sheet = node.querySelector('.sheet');
  const past = Math.abs(dx) > SWIPE;
  if (past && !node.classList.contains('armed')) buzz(10);
  node.classList.toggle('armed', past);
  node.dataset.hint = side;
  node.querySelector('.stamp').textContent = { merge: 'Merge', back: 'Send back', blocked: 'Not ready' }[side];
  node.style.setProperty('--hint', String(Math.min(Math.abs(dx) / SWIPE, 1)));
  sheet.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`;
}

function reset(node) {
  node.classList.remove('dragging', 'armed');
  node.querySelector('.sheet').style.transform = '';
  node.style.setProperty('--hint', '0');
}

function fling(node, direction) {
  node.querySelector('.sheet').style.transform = direction ? `translateX(${direction * 120}%) rotate(${direction * 18}deg)` : '';
}

function swipeable(node, pr) {
  let start = null;
  node.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    start = { x: e.clientX, y: e.clientY };
    node.setPointerCapture(e.pointerId);
  });
  node.addEventListener('pointermove', (e) => {
    if (!start || Math.abs(e.clientX - start.x) < Math.abs(e.clientY - start.y)) return;
    node.classList.add('dragging');
    hint(node, e.clientX - start.x, pr);
  });
  const end = (e) => {
    const dx = start ? e.clientX - start.x : 0;
    const tapped = start && Math.hypot(dx, e.clientY - start.y) < TAP;
    start = null;
    reset(node);
    if (tapped && e.target.closest('.media')) node.step(e.clientX - node.getBoundingClientRect().left);
    if (dx > SWIPE && pr.state === 'ready') approve(node, pr);
    if (dx < -SWIPE) reject(node, pr);
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', () => { start = null; reset(node); });
}

function say(text, undo) {
  toast.querySelector('span').textContent = text;
  const old = toast.querySelector('button');
  const button = old.cloneNode(true);
  old.replaceWith(button);
  button.hidden = !undo;
  if (undo) button.addEventListener('click', undo, { once: true });
  toast.hidden = false;
  if (!undo) setTimeout(() => { toast.hidden = true; }, UNDO_MS);
}

async function post(pr, body, url = `/api/prs/${pr.number}`) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...body, repo: pr.repo }),
  });
  return response.json().catch(() => ({ ok: false, message: `The server answered ${response.status}` }));
}

function done(node, result) {
  say(result.message);
  if (!result.ok) {
    fling(node, 0);
    return;
  }
  buzz(15);
  node.classList.add('gone');
  setTimeout(() => { node.remove(); emptyCheck(); }, 350);
}

function approve(node, pr) {
  fling(node, 1);
  const timer = setTimeout(async () => done(node, await post(pr, { action: 'merge', sha: pr.sha })), UNDO_MS);
  say(`Merging #${pr.number}…`, () => {
    clearTimeout(timer);
    fling(node, 0);
    toast.hidden = true;
  });
}

function reject(node, pr) {
  fling(node, -0.2);
  reasonEl.value = '';
  dialog.returnValue = '';
  dialog.addEventListener('close', async () => {
    if (dialog.returnValue !== 'send') {
      fling(node, 0);
      return;
    }
    done(node, await post(pr, { action: 'sendback', reason: reasonEl.value }));
  }, { once: true });
  dialog.showModal();
  reasonEl.focus();
}

function message(iconName, title, text) {
  return el('div', { className: 'empty' }, [el('span', { className: 'badge' }, [icon(iconName)]), el('h2', { textContent: title }), el('p', { textContent: text })]);
}

function emptyCheck() {
  if (!feedEl.querySelector('.card')) feedEl.replaceChildren(message('done', 'All clear', 'Nothing left to review. You get a notification when the next PR is ready.'));
}

async function subscribe(registration) {
  const response = await fetch('/api/push');
  if (!response.ok) return { ok: false, message: 'Notifications are not set up yet.' };
  const { key } = await response.json();
  const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return post({ number: 'push' }, sub.toJSON(), '/api/push');
}

function askCard(registration) {
  const yes = el('button', { type: 'button', className: 'pillbutton primary', textContent: 'Turn on' });
  const no = el('button', { type: 'button', className: 'pillbutton', textContent: 'Not now' });
  const node = el('article', { className: 'card ask' }, [
    message('bell', 'Know when to swipe', 'Get a notification on this phone when a PR is ready to review.'),
    el('div', { className: 'row' }, [no, yes]),
  ]);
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

async function load() {
  const response = await fetch('/api/prs');
  if (!response.ok) {
    feedEl.replaceChildren(message('back', 'Could not load', `GitHub or the login answered ${response.status}. Reopen the app to try again.`));
    return;
  }
  const [prs, ask] = await Promise.all([response.json(), notifications().catch(() => null)]);
  feedEl.replaceChildren(...(ask ? [ask] : []), ...prs.map((pr, i) => card(pr, i, prs.length)));
  emptyCheck();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && toast.hidden) void load();
});
void load();
