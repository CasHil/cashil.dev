const SITE = 'CasHil/cashil.dev';
const REPOS = [SITE, 'CasHil/home'];
const RANK = ['ready', 'waiting', 'failing'];
const NO_CLIPS = { problems: [], none: null, criteria: [] };

function clipsDir(pr) {
  return `https://raw.githubusercontent.com/${SITE}/proof-clips/pr-${pr.number}/${pr.head.sha.slice(0, 7)}`;
}

function previewOf(pr) {
  return `https://pr-${pr.number}.casperhildebrand.pages.dev`;
}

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

export function card(repo, pr, proof, shots = []) {
  const criteria = (proof?.criteria ?? []).map((c) => ({
    n: c.n,
    title: c.title,
    ok: c.ok,
    error: c.error ?? null,
    phone: Boolean(c.options?.phone),
    clip: c.clip ? `${clipsDir(pr)}/${c.clip}` : null,
  }));
  return {
    repo,
    number: pr.number,
    title: pr.title,
    sha: pr.head.sha,
    url: pr.html_url,
    preview: repo === SITE ? previewOf(pr) : null,
    summary: summary(pr.body),
    none: proof?.none ?? null,
    problems: proof?.problems ?? [],
    criteria,
    shots,
    state: verdict(pr, proof),
  };
}

export function github(token, fetcher = fetch) {
  return async (repo, path, init = {}) => {
    const response = await fetcher(`https://api.github.com/repos/${repo}${path}`, {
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

async function proofOf(repo, pr, fetcher) {
  if (repo !== SITE) return NO_CLIPS;
  const response = await fetcher(`${clipsDir(pr)}/results.json`);
  return response.ok ? response.json() : null;
}

async function shotsOf(repo, pr, fetcher) {
  if (repo !== SITE) return [];
  const base = `${previewOf(pr)}/_proof`;
  const sha = await fetcher(`${base}/sha.txt`);
  if (!sha.ok || (await sha.text()).trim() !== pr.head.sha) return [];
  const changes = await fetcher(`${base}/changes.json`);
  if (!changes.ok) return [];
  return (await changes.json()).map((c) => ({
    page: c.page,
    variant: c.variant,
    before: c.before ? `${base}/${c.before}` : null,
    after: `${base}/${c.after}`,
  }));
}

async function openCards(api, repo, fetcher) {
  const open = await api(repo, '/pulls?state=open&per_page=30');
  if (!open.ok) throw new Error(`GitHub answered ${open.status} for ${repo}`);
  const prs = await Promise.all(open.data.map(async ({ number }) => (await api(repo, `/pulls/${number}`)).data));
  return Promise.all(prs.map(async (pr) => {
    const [proof, shots] = await Promise.all([proofOf(repo, pr, fetcher), shotsOf(repo, pr, fetcher)]);
    return card(repo, pr, proof, shots);
  }));
}

export async function feed(api, fetcher = fetch) {
  const cards = (await Promise.all(REPOS.map((repo) => openCards(api, repo, fetcher)))).flat();
  return cards.filter((c) => c.state !== 'draft').toSorted((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state));
}

function unknownRepo(repo) {
  return REPOS.includes(repo) ? null : { ok: false, message: `Not a reviewed repo: ${repo}.` };
}

async function mergeable(api, { repo, number, sha }, fetcher) {
  const refused = unknownRepo(repo);
  if (refused) return { refused };
  const pr = (await api(repo, `/pulls/${number}`)).data;
  if (!pr || pr.head.sha !== sha) return { refused: { ok: false, message: 'The PR changed since you saw it. Pull to refresh.' } };
  const state = verdict(pr, await proofOf(repo, pr, fetcher));
  return state === 'ready' ? { pr } : { refused: { ok: false, message: `Not ready to merge: ${state}.` } };
}

export async function merge(api, target, fetcher = fetch) {
  const { repo, number, sha } = target;
  const { pr, refused } = await mergeable(api, target, fetcher);
  if (refused) return refused;
  const merged = await api(repo, `/pulls/${number}/merge`, { method: 'PUT', body: JSON.stringify({ sha, merge_method: 'merge' }) });
  if (!merged.ok) return { ok: false, message: merged.data?.message ?? `GitHub answered ${merged.status}` };
  if (pr.head.repo?.full_name === repo) await api(repo, `/git/refs/heads/${pr.head.ref}`, { method: 'DELETE' });
  return { ok: true, message: `Merged #${number}.` };
}

export async function sendBack(api, { repo, number, reason }) {
  const refused = unknownRepo(repo);
  if (refused) return refused;
  const text = reason.trim();
  if (!text) return { ok: false, message: 'Say what needs to change.' };
  const body = `**Sent back from review**\n\n${text.replace(/^/gm, '> ')}`;
  const posted = await api(repo, `/issues/${number}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
  return posted.ok ? { ok: true, message: repo === SITE ? `Sent #${number} back. Claude is on it.` : `Sent #${number} back.` } : { ok: false, message: `GitHub answered ${posted.status}` };
}
