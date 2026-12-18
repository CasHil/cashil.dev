const FALLBACK = 'A PR is ready to review.';

async function message() {
  const response = await fetch('/api/prs').catch(() => null);
  if (!response?.ok) return FALLBACK;
  const ready = (await response.json()).filter((pr) => pr.state === 'ready');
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
