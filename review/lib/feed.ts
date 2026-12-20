import { z } from 'zod';
import type { Fetcher } from './gate.ts';

const SITE = 'CasHil/cashil.dev';
const OWNER = 'CasHil';
const OWN_REPO = new RegExp(`^${OWNER}/(?!\\.\\.?$)[\\w.-]+$`);
const OPEN_PRS = `/search/issues?per_page=100&q=${encodeURIComponent(`is:pr is:open archived:false user:${OWNER}`)}`;
const RANK = ['ready', 'waiting', 'failing'];
const NO_CLIPS: Proof = { problems: [], none: null, criteria: [] };
const FAILED = new Set(['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure']);

const pull = z.object({
  number: z.number(),
  title: z.string(),
  body: z.string().nullish(),
  draft: z.boolean().optional(),
  mergeable_state: z.string().optional(),
  html_url: z.string(),
  head: z.object({ sha: z.string(), ref: z.string(), repo: z.object({ full_name: z.string() }).nullish() }),
});
type Pull = z.infer<typeof pull>;

const proofSchema = z.object({
  problems: z.array(z.string()).default([]),
  none: z.string().nullable().default(null),
  criteria: z.array(
    z.object({
      n: z.number().optional(),
      title: z.string().optional(),
      ok: z.boolean(),
      error: z.string().nullish(),
      clip: z.string().nullish(),
      options: z.object({ phone: z.boolean().optional() }).optional(),
    }),
  ),
});
type Proof = z.infer<typeof proofSchema>;

const runs = z.object({ workflow_runs: z.array(z.object({ status: z.string(), conclusion: z.string().nullable() })).optional() });
type Run = NonNullable<z.infer<typeof runs>['workflow_runs']>[number];
const search = z.object({ items: z.array(z.object({ number: z.number(), repository_url: z.string() })) });
const changes = z.array(z.object({ page: z.string(), variant: z.string(), before: z.string().nullish(), after: z.string() }));
const message = z.object({ message: z.string() });

export type State = 'draft' | 'ready' | 'waiting' | 'failing';

export interface Answer {
  ok: boolean;
  status: number;
  data: unknown;
  needs: string | null;
}

export type Api = (repo: string, path: string, init?: RequestInit) => Promise<Answer>;

interface Shot {
  page: string;
  variant: string;
  before: string | null;
  after: string;
}

export interface Card {
  repo: string;
  number: number;
  title: string;
  sha: string;
  url: string;
  preview: string | null;
  summary: string;
  none: string | null;
  problems: string[];
  criteria: { n: number | undefined; title: string | undefined; ok: boolean; error: string | null; phone: boolean; clip: string | null }[];
  shots: Shot[];
  state: State;
}

export interface Outcome {
  ok: boolean;
  message: string;
}

interface Target {
  repo: string;
  number: number;
}

function clipsDir(pr: Pull): string {
  return `https://raw.githubusercontent.com/${SITE}/proof-clips/pr-${pr.number}/${pr.head.sha.slice(0, 7)}`;
}

function previewOf(pr: Pull): string {
  return `https://pr-${pr.number}.casperhildebrand.pages.dev`;
}

export function summary(body: string | null | undefined): string {
  const match = /^## Summary\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(body ?? '');
  const text = (match?.[1] ?? '').replace(/<!--[\s\S]*?-->/g, '').trim();
  return text.split(/\n\s*\n/)[0]?.trim() ?? '';
}

export function checksFailed(list: Run[] | undefined): boolean {
  return (list ?? []).some((run) => run.status === 'completed' && FAILED.has(run.conclusion ?? ''));
}

function holds(proof: Proof): boolean {
  return proof.problems.length === 0 && proof.criteria.every((c) => c.ok);
}

export function verdict(pr: Pull, proof: Proof | null, failed = false): State {
  if (pr.draft) return 'draft';
  if (failed) return 'failing';
  if (!proof) return 'waiting';
  if (!holds(proof)) return 'failing';
  if (pr.mergeable_state === 'clean') return 'ready';
  return pr.mergeable_state === 'blocked' || pr.mergeable_state === 'unknown' ? 'waiting' : 'failing';
}

export function card(repo: string, pr: Pull, proof: Proof | null, shots: Shot[] = []): Card {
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

export function github(token: string | undefined, fetcher: Fetcher = fetch): Api {
  return async (repo, path, init = {}) => {
    const response = await fetcher(`https://api.github.com${repo ? `/repos/${repo}` : ''}${path}`, {
      ...init,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'user-agent': 'review.cashil.dev',
        'x-github-api-version': '2022-11-28',
      },
    });
    const data: unknown = response.status === 204 ? null : await response.json();
    return { ok: response.ok, status: response.status, data, needs: response.headers.get('x-accepted-github-permissions') };
  };
}

async function proofOf(repo: string, pr: Pull, fetcher: Fetcher): Promise<Proof | null> {
  if (repo !== SITE) return NO_CLIPS;
  const response = await fetcher(`${clipsDir(pr)}/results.json`);
  return response.ok ? (proofSchema.safeParse(await response.json()).data ?? null) : null;
}

async function shotsOf(repo: string, pr: Pull, fetcher: Fetcher): Promise<Shot[]> {
  if (repo !== SITE) return [];
  const base = `${previewOf(pr)}/_proof`;
  const sha = await fetcher(`${base}/sha.txt`);
  if (!sha.ok || (await sha.text()).trim() !== pr.head.sha) return [];
  const manifest = await fetcher(`${base}/changes.json`);
  if (!manifest.ok) return [];
  return (changes.safeParse(await manifest.json()).data ?? []).map((c) => ({
    page: c.page,
    variant: c.variant,
    before: c.before ? `${base}/${c.before}` : null,
    after: `${base}/${c.after}`,
  }));
}

async function cardFor(api: Api, { repo, number }: Target, fetcher: Fetcher): Promise<Card | null> {
  const pr = pull.safeParse((await api(repo, `/pulls/${number}`)).data).data;
  if (!pr) return null;
  const [proof, shots, checks] = await Promise.all([
    proofOf(repo, pr, fetcher),
    shotsOf(repo, pr, fetcher),
    api(repo, `/actions/runs?head_sha=${pr.head.sha}&per_page=100`),
  ]);
  return { ...card(repo, pr, proof, shots), state: verdict(pr, proof, checksFailed(runs.safeParse(checks.data).data?.workflow_runs)) };
}

export async function feed(api: Api, fetcher: Fetcher = fetch): Promise<Card[]> {
  const found = await api('', OPEN_PRS);
  if (!found.ok) throw new Error(`GitHub answered ${found.status} to the PR search`);
  const open = search.parse(found.data).items.map((item) => ({ repo: item.repository_url.split('/repos/')[1] ?? '', number: item.number }));
  const cards = await Promise.all(open.filter(({ repo }) => OWN_REPO.test(repo)).map((target) => cardFor(api, target, fetcher)));
  return cards.filter((c): c is Card => c !== null && c.state !== 'draft').toSorted((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state));
}

function unknownRepo(repo: string): Outcome | null {
  return OWN_REPO.test(repo) ? null : { ok: false, message: `Not one of ${OWNER}'s repos: ${repo}.` };
}

async function mergeable(api: Api, { repo, number, sha }: Target & { sha: string }, fetcher: Fetcher): Promise<{ pr: Pull; refused?: never } | { refused: Outcome; pr?: never }> {
  const refused = unknownRepo(repo);
  if (refused) return { refused };
  const pr = pull.safeParse((await api(repo, `/pulls/${number}`)).data).data;
  if (!pr || pr.head.sha !== sha) return { refused: { ok: false, message: 'The PR changed since you saw it. Pull to refresh.' } };
  const state = verdict(pr, await proofOf(repo, pr, fetcher));
  return state === 'ready' ? { pr } : { refused: { ok: false, message: `Not ready to merge: ${state}.` } };
}

export function refusal(repo: string, answer: Answer): Outcome {
  if (answer.status !== 403) return { ok: false, message: message.safeParse(answer.data).data?.message ?? `GitHub answered ${answer.status}` };
  const needs = answer.needs ? ` It needs ${answer.needs.replaceAll(',', ', ')}.` : '';
  return { ok: false, message: `The review token may not write to ${repo}.${needs} Add the repo to REVIEW_GITHUB_TOKEN at github.com/settings/personal-access-tokens.` };
}

export async function merge(api: Api, target: Target & { sha: string }, fetcher: Fetcher = fetch): Promise<Outcome> {
  const { repo, number, sha } = target;
  const { pr, refused } = await mergeable(api, target, fetcher);
  if (refused) return refused;
  const merged = await api(repo, `/pulls/${number}/merge`, { method: 'PUT', body: JSON.stringify({ sha, merge_method: 'merge' }) });
  if (!merged.ok) return refusal(repo, merged);
  if (pr.head.repo?.full_name === repo) await api(repo, `/git/refs/heads/${pr.head.ref}`, { method: 'DELETE' });
  return { ok: true, message: `Merged #${number}.` };
}

export async function sendBack(api: Api, { repo, number, reason }: Target & { reason: string }): Promise<Outcome> {
  const refused = unknownRepo(repo);
  if (refused) return refused;
  const text = reason.trim();
  if (!text) return { ok: false, message: 'Say what needs to change.' };
  const body = `**Sent back from review**\n\n${text.replace(/^/gm, '> ')}`;
  const posted = await api(repo, `/issues/${number}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
  return posted.ok ? { ok: true, message: repo === SITE ? `Sent #${number} back. Claude is on it.` : `Sent #${number} back.` } : refusal(repo, posted);
}
