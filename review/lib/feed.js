const REPO = 'CasHil/cashil.dev';
const API = `https://api.github.com/repos/${REPO}`;
const RANK = ['ready', 'waiting', 'failing'];
const CLIPS = `https://raw.githubusercontent.com/${REPO}/proof-clips`;

export function summary(body) {
  const match = /^## Summary\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(body ?? '');
  const text = (match?.[1] ?? '').replace(/<!--[\s\S]*?-->/g, '').trim();
  return text.split(/\n\s*\n/)[0]?.trim() ?? '';
}

export function verdict(pr, proof) {
  if (pr.draft) return 'draft';
  if (!proof) return 'waiting';
  const held = (proof.problems ?? []).length === 0 && proof.criteria.every((c) => c.ok);
  if (!held) return 'failing';
  if (pr.mergeable_state === 'clean') return 'ready';
  return pr.mergeable_state === 'blocked' || pr.mergeable_state === 'unknown' ? 'waiting' : 'failing';
}

export function card(pr, proof) {
  const sha = pr.head.sha.slice(0, 7);
  const base = `${CLIPS}/pr-${pr.number}/${sha}`;
  const criteria = (proof?.criteria ?? []).map((c) => ({
    n: c.n,
    title: c.title,
    ok: c.ok,
    error: c.error ?? null,
    phone: Boolean(c.options?.phone),
    clip: c.clip ? `${base}/${c.clip}` : null,
  }));
  return {
    number: pr.number,
    title: pr.title,
    sha: pr.head.sha,
    url: pr.html_url,
    preview: `https://pr-${pr.number}.casperhildebrand.pages.dev`,
    summary: summary(pr.body),
    none: proof?.none ?? null,
    problems: proof?.problems ?? [],
    criteria,
    state: verdict(pr, proof),
  };
}

export function github(token, fetcher = fetch) {
  return async (path, init = {}) => {
    const response = await fetcher(`${API}${path}`, {
      ...init,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'user-agent': 'review.cashil.dev',
        'x-github-api-version': '2022-11-28',
      },
    });
    const data = response.status === 204 ? null : await response.json();
    return { ok: response.ok, status: response.status, data };
  };
}

async function clipResults(pr, fetcher) {
  const response = await fetcher(`${CLIPS}/pr-${pr.number}/${pr.head.sha.slice(0, 7)}/results.json`);
  return response.ok ? response.json() : null;
}

export async function feed(api, fetcher = fetch) {
  const open = await api('/pulls?state=open&per_page=30');
  if (!open.ok) throw new Error(`GitHub answered ${open.status}`);
  const prs = await Promise.all(open.data.map(async ({ number }) => (await api(`/pulls/${number}`)).data));
  const cards = await Promise.all(prs.map(async (pr) => card(pr, await clipResults(pr, fetcher))));
  return cards.filter((c) => c.state !== 'draft').toSorted((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state));
}

export async function merge(api, number, sha, fetcher = fetch) {
  const pr = (await api(`/pulls/${number}`)).data;
  if (!pr || pr.head.sha !== sha) return { ok: false, message: 'The PR changed since you saw it. Pull to refresh.' };
  const state = verdict(pr, await clipResults(pr, fetcher));
  if (state !== 'ready') return { ok: false, message: `Not ready to merge: ${state}.` };
  const merged = await api(`/pulls/${number}/merge`, { method: 'PUT', body: JSON.stringify({ sha, merge_method: 'merge' }) });
  if (!merged.ok) return { ok: false, message: merged.data?.message ?? `GitHub answered ${merged.status}` };
  if (pr.head.repo?.full_name === REPO) await api(`/git/refs/heads/${pr.head.ref}`, { method: 'DELETE' });
  return { ok: true, message: `Merged #${number}.` };
}

export async function sendBack(api, number, reason) {
  const text = reason.trim();
  if (!text) return { ok: false, message: 'Say what needs to change.' };
  const body = `**Sent back from review**\n\n${text.replace(/^/gm, '> ')}`;
  const posted = await api(`/issues/${number}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
  return posted.ok ? { ok: true, message: `Sent #${number} back.` } : { ok: false, message: `GitHub answered ${posted.status}` };
}
