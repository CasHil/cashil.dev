export const keyOf = (pr) => `${pr.repo}#${pr.number}`;

export async function inBackground({ pr, body, bringBack }, { post, say, pending, reload = () => {} }) {
  pending.add(keyOf(pr));
  const result = await post(pr, body).catch(() => ({ ok: false, message: 'No connection. Try again.' }));
  pending.delete(keyOf(pr));
  say(result);
  if (!result.ok) bringBack();
  if (result.stale) reload();
  return result;
}

export function sendAway(setAside, run) {
  const bringBack = setAside();
  void run(bringBack);
  return bringBack;
}

const RANK = ['ready', 'waiting', 'failing'];

export function within(promise, ms, fallback = null) {
  return Promise.race([promise.catch(() => fallback), new Promise((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

const LIST_TIMEOUT_MS = 15000;
const CARD_TIMEOUT_MS = 20000;

async function cardOf(fetcher, { repo, number }) {
  const response = await fetcher(`/api/prs/${number}?repo=${encodeURIComponent(repo)}`, { signal: AbortSignal.timeout(CARD_TIMEOUT_MS) }).catch(() => null);
  return response?.ok ? response.json().catch(() => null) : null;
}

export async function loadCards(fetcher, onProgress = () => {}) {
  const list = await fetcher('/api/prs', { signal: AbortSignal.timeout(LIST_TIMEOUT_MS) }).catch(() => null);
  if (!list?.ok) return { status: list?.status ?? 0, cards: null, missing: 0 };
  const targets = await list.json();
  let done = 0;
  onProgress(done, targets.length);
  const cards = await Promise.all(targets.map(async (target) => {
    const loaded = await cardOf(fetcher, target);
    done += 1;
    onProgress(done, targets.length);
    return loaded;
  }));
  const missing = cards.filter((c) => !c).length;
  return { status: list.status, cards: cards.filter((c) => c && c.state !== 'draft').toSorted((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state)), missing };
}
