const SITE = 'CasHil/cashil.dev';
const OWNER = 'CasHil';
const OWN_REPO = new RegExp(`^${OWNER}/(?!\\.\\.?$)[\\w.-]+$`);
const OPEN_PRS = `/search/issues?per_page=100&q=${encodeURIComponent(`is:pr is:open archived:false user:${OWNER}`)}`;
const RANK = ['ready', 'waiting', 'failing'];
const NO_CLIPS = { problems: [], none: null, criteria: [] };
const UPSTREAM_TIMEOUT_MS = 8000;
const FAILED = new Set(['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure']);

function clipsDir(pr) {
  return `https://raw.githubusercontent.com/${SITE}/proof-clips/pr-${pr.number}/${pr.head.sha.slice(0, 7)}`;
}

function previewOf(pr) {
  return `https://pr-${pr.number}.casperhildebrand.pages.dev`;
}

const SUMMARY_WORDS = 50;

function summarySection(body) {
  const match = /^## Summary\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(body ?? '');
  return (match?.[1] ?? '').replace(/<!--[\s\S]*?-->/g, '').trim();
}

export function summary(body) {
  return summarySection(body).split(/\n\s*\n/)[0]?.trim() ?? '';
}

export function longSummary(body) {
  const words = summarySection(body).replace(/^```[\s\S]*?^```/gm, '').split(/\s+/).filter((w) => /\w/.test(w)).length;
  return words > SUMMARY_WORDS ? `The summary is ${words} words. Keep it to ${SUMMARY_WORDS} (a sketch in a code block doesn't count): a change that needs more to explain is too big for one PR. Split it, or cut the summary.` : null;
}

const runFailed = (run) => run.status === 'completed' && FAILED.has(run.conclusion);

function byWorkflow(runs) {
  const groups = new Map();
  for (const run of runs ?? []) groups.set(run.workflow_id, [...(groups.get(run.workflow_id) ?? []), run]);
  return [...groups.values()].map((group) => group.toSorted((a, b) => (a.id ?? 0) - (b.id ?? 0)));
}

async function stillFailing(group, jobsOf) {
  if (runFailed(group.at(-1))) return true;
  if (!group.some(runFailed)) return false;
  const latest = new Map();
  for (const jobs of await Promise.all(group.map((run) => jobsOf(run.id)))) {
    for (const job of jobs) if (job.conclusion && job.conclusion !== 'skipped') latest.set(job.name, job.conclusion);
  }
  return [...latest.values()].some((conclusion) => FAILED.has(conclusion));
}

export async function checksFailed(runs, jobsOf) {
  return (await Promise.all(byWorkflow(runs).map((group) => stillFailing(group, jobsOf)))).some(Boolean);
}

function holds(proof) {
  return (proof.problems ?? []).length === 0 && proof.criteria.every((c) => c.ok);
}

function stackedOn(pr) {
  const base = pr.base?.ref;
  const main = pr.base?.repo?.default_branch;
  return base && main && base !== main ? base : null;
}

const failingNow = (pr, failed) => failed || longSummary(pr.body) !== null;

export function verdict(pr, proof, failed = false) {
  if (pr.draft) return 'draft';
  if (stackedOn(pr)) return 'waiting';
  if (failingNow(pr, failed)) return 'failing';
  if (!proof) return 'waiting';
  if (!holds(proof)) return 'failing';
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
    head: pr.head.ref,
    base: pr.base.ref,
    url: pr.html_url,
    preview: repo === SITE ? previewOf(pr) : null,
    summary: summary(pr.body),
    none: proof?.none ?? null,
    problems: [...(proof?.problems ?? []), ...[longSummary(pr.body)].filter(Boolean)],
    criteria,
    shots,
    state: verdict(pr, proof),
  };
}

export function github(token, fetcher = fetch) {
  return async (repo, path, init = {}) => {
    const response = await fetcher(`https://api.github.com${repo ? `/repos/${repo}` : ''}${path}`, {
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      ...init,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'user-agent': 'review.cashil.dev',
        'x-github-api-version': '2022-11-28',
      },
    });
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, data, needs: response.headers.get('x-accepted-github-permissions') };
  };
}

async function proofOf(repo, pr, fetcher) {
  if (repo !== SITE) return NO_CLIPS;
  const response = await fetcher(`${clipsDir(pr)}/results.json`);
  return response.ok ? response.json().catch(() => null) : null;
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

const UNREACHABLE = () => new Response(null, { status: 504 });

function patient(fetcher) {
  return (url) => fetcher(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) }).catch(UNREACHABLE);
}

export async function cardFor(api, { repo, number }, fetcher = fetch) {
  if (!OWN_REPO.test(repo)) return null;
  const proofFetch = patient(fetcher);
  const pr = (await api(repo, `/pulls/${number}`)).data;
  if (!pr?.head?.sha) return null;
  const [proof, shots, checks] = await Promise.all([
    proofOf(repo, pr, proofFetch),
    shotsOf(repo, pr, proofFetch),
    api(repo, `/actions/runs?head_sha=${pr.head.sha}&per_page=100`),
  ]);
  const jobsOf = async (id) => (await api(repo, `/actions/runs/${id}/jobs?filter=latest&per_page=100`)).data?.jobs ?? [];
  return { ...card(repo, pr, proof, shots), state: verdict(pr, proof, await checksFailed(checks.data?.workflow_runs, jobsOf)) };
}

export async function openPrs(api) {
  const found = await api('', OPEN_PRS);
  if (!found.ok) throw new Error(`GitHub answered ${found.status} to the PR search`);
  const open = found.data.items.map((item) => ({ repo: item.repository_url.split('/repos/')[1], number: item.number }));
  return open.filter(({ repo }) => OWN_REPO.test(repo));
}

function ranked(cards) {
  return cards.filter((c) => c && c.state !== 'draft').toSorted((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state));
}

export async function feed(api, fetcher = fetch) {
  return ranked(await Promise.all((await openPrs(api)).map((target) => cardFor(api, target, fetcher))));
}

function unknownRepo(repo) {
  return OWN_REPO.test(repo) ? null : { ok: false, message: `Not one of ${OWNER}'s repos: ${repo}.` };
}

async function mergeable(api, { repo, number, sha }, fetcher) {
  const refused = unknownRepo(repo);
  if (refused) return { refused };
  const pr = (await api(repo, `/pulls/${number}`)).data;
  if (!pr || pr.head.sha !== sha) return { refused: { ok: false, stale: true, message: `#${number} got new commits since you saw it. It is back with them.` } };
  const below = stackedOn(pr);
  if (below) return { refused: { ok: false, message: `#${number} sits on ${below}, not main. Merge the PR below it first.` } };
  const state = verdict(pr, await proofOf(repo, pr, fetcher));
  return state === 'ready' ? { pr } : { refused: { ok: false, message: `Not ready to merge: ${state}.` } };
}

export function refusal(repo, answer) {
  if (answer.status !== 403) return { ok: false, message: answer.data?.message ?? `GitHub answered ${answer.status}` };
  const needs = answer.needs ? ` It needs ${answer.needs.replaceAll(',', ', ')}.` : '';
  return { ok: false, message: `The review token may not write to ${repo}.${needs} Add the repo to REVIEW_GITHUB_TOKEN at github.com/settings/personal-access-tokens.` };
}

export async function merge(api, target, fetcher = fetch) {
  const { repo, number, sha } = target;
  const { pr, refused } = await mergeable(api, target, fetcher);
  if (refused) return refused;
  const merged = await api(repo, `/pulls/${number}/merge`, { method: 'PUT', body: JSON.stringify({ sha, merge_method: 'merge' }) });
  if (!merged.ok) return refusal(repo, merged);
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
  return posted.ok ? { ok: true, message: repo === SITE ? `Sent #${number} back. Claude is on it.` : `Sent #${number} back.` } : refusal(repo, posted);
}
