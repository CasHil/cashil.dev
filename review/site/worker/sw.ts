import { cards } from '../../lib/card.ts';

const FALLBACK = 'A PR is ready to review.';

function serviceWorker(scope: typeof self): ServiceWorkerGlobalScope {
  if (scope instanceof ServiceWorkerGlobalScope) return scope;
  throw new Error('sw.js only runs as a service worker.');
}

const sw = serviceWorker(self);

async function message(): Promise<string> {
  const response = await fetch('/api/prs').catch(() => null);
  if (!response?.ok) return FALLBACK;
  const parsed = cards.safeParse(await response.json().catch(() => null));
  if (!parsed.success) return FALLBACK;
  const ready = parsed.data.filter((pr) => pr.state === 'ready');
  const [only] = ready;
  if (only && ready.length === 1) return `${only.repo.split('/')[1]} #${only.number}: ${only.title}`;
  return ready.length > 1 ? `${ready.length} PRs are ready to review.` : FALLBACK;
}

sw.addEventListener('push', (event) => {
  event.waitUntil(message().then((body) => sw.registration.showNotification('Ready to review', {
    body,
    icon: '/pwa/icon-192.png',
    badge: '/pwa/icon-192.png',
    tag: 'ready',
  })));
});

sw.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(sw.clients.matchAll({ type: 'window' }).then((open) => (open[0] ? open[0].focus() : sw.clients.openWindow('/'))));
});
