const SWIPE = 110;
const UNDO_MS = 4000;
const LABELS = { ready: 'Ready to merge', waiting: 'Checks still running', failing: 'Something fails' };

const feedEl = document.querySelector('#feed');
const dialog = document.querySelector('#send-back');
const reasonEl = document.querySelector('#reason');
const toast = document.querySelector('#toast');

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function clip(c) {
  const caption = el('figcaption', { className: c.ok ? 'ok' : 'bad', textContent: `${c.n}. ${c.title}` });
  const parts = [caption];
  if (c.clip) parts.push(el('img', { src: c.clip, alt: `Clip of ${c.title}`, className: c.phone ? 'phone' : '', loading: 'lazy', draggable: false }));
  if (c.error) parts.push(el('p', { className: 'error', textContent: c.error }));
  return el('figure', {}, parts);
}

function proof(pr) {
  const notes = pr.problems.map((p) => el('p', { className: 'error', textContent: p }));
  if (pr.none) notes.push(el('p', { className: 'note', textContent: `Nothing visible changes: ${pr.none}` }));
  if (pr.state === 'waiting' && pr.preview && pr.criteria.length === 0) notes.push(el('p', { className: 'note', textContent: 'Clips are still recording.' }));
  const preview = pr.preview ? [el('p', {}, [el('a', { className: 'preview', href: pr.preview, target: '_blank', rel: 'noopener', textContent: 'Open the preview' })])] : [];
  return el('div', { className: 'clips' }, [...pr.criteria.map(clip), ...notes, ...preview]);
}

function card(pr) {
  const link = el('a', { href: pr.url, target: '_blank', rel: 'noopener', textContent: `${pr.repo.split('/')[1]} #${pr.number}` });
  const mergeBtn = el('button', { type: 'button', className: 'merge', textContent: 'Merge', disabled: pr.state !== 'ready' });
  const backBtn = el('button', { type: 'button', className: 'back', textContent: 'Send back' });
  const node = el('article', { className: 'card' }, [
    el('header', {}, [link, el('h1', { textContent: pr.title })]),
    el('p', { className: `state ${pr.state}`, textContent: LABELS[pr.state] ?? pr.state }),
    el('p', { className: 'summary', textContent: pr.summary }),
    proof(pr),
    el('div', { className: 'row' }, [backBtn, mergeBtn]),
  ]);
  mergeBtn.addEventListener('click', () => approve(node, pr));
  backBtn.addEventListener('click', () => reject(node, pr));
  swipeable(node, pr);
  return node;
}

function hint(node, dx, pr) {
  const right = pr.state === 'ready' ? 'MERGE' : `NOT READY: ${LABELS[pr.state] ?? pr.state}`;
  node.dataset.hint = dx > 0 ? right : 'SEND BACK';
  node.style.setProperty('--hint', String(Math.min(Math.abs(dx) / SWIPE, 1)));
  node.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`;
}

function reset(node) {
  node.classList.remove('dragging');
  node.style.transform = '';
  node.style.setProperty('--hint', '0');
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
    start = null;
    reset(node);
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
    node.style.transform = '';
    return;
  }
  node.style.opacity = '0';
  setTimeout(() => { node.remove(); emptyCheck(); }, 250);
}

function approve(node, pr) {
  node.style.transform = 'translateX(110%)';
  const timer = setTimeout(async () => done(node, await post(pr, { action: 'merge', sha: pr.sha })), UNDO_MS);
  say(`Merging #${pr.number}…`, () => {
    clearTimeout(timer);
    node.style.transform = '';
    toast.hidden = true;
  });
}

function reject(node, pr) {
  reasonEl.value = '';
  dialog.returnValue = '';
  dialog.addEventListener('close', async () => {
    if (dialog.returnValue !== 'send') return;
    done(node, await post(pr, { action: 'sendback', reason: reasonEl.value }));
  }, { once: true });
  dialog.showModal();
  reasonEl.focus();
}

function emptyCheck() {
  if (!feedEl.querySelector('.card')) feedEl.replaceChildren(el('p', { className: 'empty', textContent: 'Nothing left to review.' }));
}

async function subscribe(registration) {
  const response = await fetch('/api/push');
  if (!response.ok) return { ok: false, message: 'Notifications are not set up yet.' };
  const { key } = await response.json();
  const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return post({ number: 'push' }, sub.toJSON(), '/api/push');
}

function askCard(registration) {
  const yes = el('button', { type: 'button', className: 'merge', textContent: 'Turn on' });
  const no = el('button', { type: 'button', className: 'ghost', textContent: 'Not now' });
  const node = el('article', { className: 'card ask' }, [
    el('div', { className: 'stage' }, [el('p', { className: 'text', textContent: 'Get a notification on this phone when a PR is ready to swipe.' })]),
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
    feedEl.replaceChildren(el('p', { className: 'empty', textContent: `Could not load PRs (${response.status}).` }));
    return;
  }
  const [prs, ask] = await Promise.all([response.json(), notifications().catch(() => null)]);
  feedEl.replaceChildren(...(ask ? [ask] : []), ...prs.map(card));
  emptyCheck();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && toast.hidden) void load();
});
void load();
