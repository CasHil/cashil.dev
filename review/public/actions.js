export const keyOf = (pr) => `${pr.repo}#${pr.number}`;

export async function inBackground({ pr, body, bringBack }, { post, say, pending }) {
  pending.add(keyOf(pr));
  const result = await post(pr, body).catch(() => ({ ok: false, message: 'No connection. Try again.' }));
  pending.delete(keyOf(pr));
  say(result);
  if (!result.ok) bringBack();
  return result;
}

export function sendAway(setAside, run) {
  const bringBack = setAside();
  void run(bringBack);
  return bringBack;
}

const RANK = ['ready', 'waiting', 'failing'];

async function cardOf(fetcher, { repo, number }) {
  const response = await fetcher(`/api/prs/${number}?repo=${encodeURIComponent(repo)}`).catch(() => null);
  return response?.ok ? response.json().catch(() => null) : null;
}

export async function loadCards(fetcher) {
  const list = await fetcher('/api/prs');
  if (!list.ok) return { status: list.status, cards: null };
  const cards = await Promise.all((await list.json()).map((target) => cardOf(fetcher, target)));
  return { status: list.status, cards: cards.filter((c) => c && c.state !== 'draft').toSorted((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state)) };
}
