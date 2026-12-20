const FALLBACK = 'A PR is ready to review.';

async function readyCards() {
  const list = await fetch('/api/prs');
  if (!list.ok) return [];
  const cards = await Promise.all((await list.json()).map(({ repo, number }) =>
    fetch(`/api/prs/${number}?repo=${encodeURIComponent(repo)}`).then((r) => (r.ok ? r.json() : null), () => null)));
  return cards.filter((pr) => pr?.state === 'ready');
}

async function message() {
  const ready = await readyCards().catch(() => []);
  if (ready.length === 1) return `${ready[0].repo.split('/')[1]} #${ready[0].number}: ${ready[0].title}`;
  return ready.length > 1 ? `${ready.length} PRs are ready to review.` : FALLBACK;
}

self.addEventListener('push', (event) => {
  event.waitUntil(message().then((body) => self.registration.showNotification('Ready to review', {
    body,
    icon: '/pwa/icon-192.png',
    badge: '/pwa/icon-192.png',
    tag: 'ready',
  })));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((open) => (open[0] ? open[0].focus() : self.clients.openWindow('/'))));
});
