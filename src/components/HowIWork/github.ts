export const REPOS = {
  doubletake: { repo: "doubletake", checks: "Check" },
  blog: { repo: "blog", checks: "Checks" },
  lessons: { repo: "informatica", checks: "Checks" },
  olafRs: { repo: "olaf-rs", checks: "Rust port" },
  cashilDev: { repo: "cashil.dev", checks: "Check and deploy" },
} as const;

export type RepoId = keyof typeof REPOS;

type Outcome = "passed" | "failed" | "running";

export interface Check {
  id: number;
  outcome: Outcome;
  minutes: number;
}

interface Change {
  title: string;
  url: string;
  mergedAt: number;
}

export interface Snapshot {
  at: number;
  open: Record<Outcome | "quiet", number>;
  mergedToday: number;
  projects: Record<RepoId, { checks: Check[]; latest: Change | null }>;
}

interface Run {
  id: number;
  workflow: string;
  commit: string;
  outcome: Outcome | null;
  minutes: number;
  pulls: number[];
}

interface Pull extends Change {
  number: number;
  repo: string;
}

type Fields = Record<string, unknown>;

const API = "https://api.github.com";
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const SHOWN_CHECKS = 20;

const isFields = (value: unknown): value is Fields => typeof value === "object" && value !== null;
const text = (value: unknown) => (typeof value === "string" ? value : "");
const count = (value: unknown) => (typeof value === "number" ? value : 0);
const list = (value: unknown, key: string): Fields[] => {
  const found = isFields(value) ? value[key] : null;
  if (!Array.isArray(found)) throw new Error(`GitHub's answer has no ${key}`);
  return found.filter(isFields);
};

const FAILURES = ["failure", "timed_out", "startup_failure"];

function outcomeOf({ status, conclusion }: Fields): Outcome | null {
  if (status !== "completed") return "running";
  if (conclusion === "success") return "passed";
  return FAILURES.includes(text(conclusion)) ? "failed" : null;
}

function readRun(run: Fields): Run {
  return {
    id: count(run["id"]),
    workflow: text(run["name"]),
    commit: text(run["head_sha"]),
    outcome: outcomeOf(run),
    minutes: (Date.parse(text(run["updated_at"])) - Date.parse(text(run["run_started_at"]))) / MINUTE_MS,
    pulls: list(run, "pull_requests").map((pull) => count(pull["number"])),
  };
}

function readPull(pull: Fields): Pull {
  const merge = pull["pull_request"];
  return {
    number: count(pull["number"]),
    repo: text(pull["repository_url"]).replace(/^.*\//, ""),
    title: text(pull["title"]),
    url: text(pull["html_url"]),
    mergedAt: Date.parse(text(isFields(merge) ? merge["merged_at"] : "")),
  };
}

async function get(path: string): Promise<unknown> {
  const response = await fetch(`${API}/${path}`, { credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return await response.json();
}

async function pullsThat(are: string): Promise<Pull[]> {
  const repos = Object.values(REPOS).map(({ repo }) => `repo:CasHil/${repo}`);
  const query = new URLSearchParams({ q: ["is:pr", are, ...repos].join(" "), sort: "updated", per_page: "100" });
  return list(await get(`search/issues?${query}`), "items").map(readPull);
}

async function runsOf(repo: string): Promise<Run[]> {
  return list(await get(`repos/CasHil/${repo}/actions/runs?per_page=100`), "workflow_runs").map(readRun);
}

function stateOf(number: number, newestFirst: Run[]): Outcome | "quiet" {
  const runs = newestFirst.filter((run) => run.pulls.includes(number));
  const current = runs.filter((run) => run.commit === runs[0]?.commit);
  const latest = current.filter((run, at) => current.findIndex(({ workflow }) => workflow === run.workflow) === at);
  const outcomes = latest.map((run) => run.outcome);
  return (["running", "failed", "passed"] as const).find((outcome) => outcomes.includes(outcome)) ?? "quiet";
}

function checksIn(runs: Run[], workflow: string): Check[] {
  return runs
    .filter((run) => run.workflow === workflow)
    .flatMap(({ id, outcome, minutes }) => (outcome ? [{ id, outcome, minutes }] : []))
    .slice(0, SHOWN_CHECKS)
    .toReversed();
}

export async function loadSnapshot(): Promise<Snapshot> {
  const at = Date.now();
  const [open, merged, doubletake, blog, lessons, olafRs, cashilDev] = await Promise.all([
    pullsThat("is:open"),
    pullsThat("is:merged"),
    runsOf(REPOS.doubletake.repo),
    runsOf(REPOS.blog.repo),
    runsOf(REPOS.lessons.repo),
    runsOf(REPOS.olafRs.repo),
    runsOf(REPOS.cashilDev.repo),
  ]);
  const runs = { doubletake, blog, lessons, olafRs, cashilDev };
  const newest = merged.toSorted((a, b) => b.mergedAt - a.mergedAt);
  const project = (id: RepoId) => ({
    checks: checksIn(runs[id], REPOS[id].checks),
    latest: newest.find(({ repo }) => repo === REPOS[id].repo) ?? null,
  });
  const states = Object.values(REPOS).flatMap(({ repo }, position) =>
    open.filter((pull) => pull.repo === repo).map(({ number }) => stateOf(number, Object.values(runs)[position] ?? [])),
  );
  const inState = (state: Outcome | "quiet") => states.filter((each) => each === state).length;
  return {
    at,
    open: { running: inState("running"), failed: inState("failed"), passed: inState("passed"), quiet: inState("quiet") },
    mergedToday: newest.filter(({ mergedAt }) => at - mergedAt < DAY_MS).length,
    projects: {
      doubletake: project("doubletake"),
      blog: project("blog"),
      lessons: project("lessons"),
      olafRs: project("olafRs"),
      cashilDev: project("cashilDev"),
    },
  };
}

export function typicalMinutes(checks: Check[]): number {
  const done = checks.filter(({ outcome }) => outcome !== "running").map(({ minutes }) => minutes);
  return done.toSorted((a, b) => a - b)[Math.floor(done.length / 2)] ?? 0;
}
