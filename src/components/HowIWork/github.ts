const REPOS = ["doubletake", "blog", "informatica", "olaf-rs", "cashil.dev"];

type Outcome = "passed" | "failed" | "running";

export interface Snapshot {
  open: number;
  running: number;
  failed: number;
  merged: number;
}

interface Run {
  workflow: string;
  commit: string;
  outcome: Outcome | null;
  pulls: number[];
}

interface Pull {
  number: number;
  repo: string;
  mergedAt: number;
}

type Fields = Record<string, unknown>;

const API = "https://api.github.com";
const DAY_MS = 24 * 60 * 60 * 1000;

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
    workflow: text(run["name"]),
    commit: text(run["head_sha"]),
    outcome: outcomeOf(run),
    pulls: list(run, "pull_requests").map((pull) => count(pull["number"])),
  };
}

function readPull(pull: Fields): Pull {
  const merge = pull["pull_request"];
  return {
    number: count(pull["number"]),
    repo: text(pull["repository_url"]).replace(/^.*\//, ""),
    mergedAt: Date.parse(text(isFields(merge) ? merge["merged_at"] : "")),
  };
}

async function get(path: string): Promise<unknown> {
  const response = await fetch(`${API}/${path}`, { credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return await response.json();
}

async function pullsThat(are: string): Promise<Pull[]> {
  const repos = REPOS.map((repo) => `repo:CasHil/${repo}`);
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

export async function loadSnapshot(): Promise<Snapshot> {
  const now = Date.now();
  const [open, merged, ...runs] = await Promise.all([pullsThat("is:open"), pullsThat("is:merged"), ...REPOS.map(runsOf)]);
  const states = REPOS.flatMap((repo, at) => open.filter((pull) => pull.repo === repo).map(({ number }) => stateOf(number, runs[at] ?? [])));
  return {
    open: open.length,
    running: states.filter((state) => state === "running").length,
    failed: states.filter((state) => state === "failed").length,
    merged: merged.filter(({ mergedAt }) => now - mergedAt < DAY_MS).length,
  };
}
