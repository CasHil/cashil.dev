import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { assert } from "vitest";
import { LanguageProvider } from "../../context/LanguageContext";
import { translations } from "../../i18n/translations";
import HowIWork from "./HowIWork";
import { ago } from "./ProjectRow";

const NOW = Date.parse("2026-01-10T12:00:00Z");
const copy = translations.en.howIWork;
const minutesAgo = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

const numbers = () => document.querySelector("[data-numbers]");

let nextId = 1;
const run = (pull: number, conclusion: string | null, rest: object = {}) => ({
  id: nextId++,
  name: "Check",
  head_sha: `commit-of-${pull}`,
  status: conclusion === null ? "in_progress" : "completed",
  conclusion,
  run_started_at: minutesAgo(60),
  updated_at: minutesAgo(57),
  pull_requests: [{ number: pull }],
  ...rest,
});

const pull = (number: number, repo: string, merged_at: string | null = null) => ({
  number,
  title: `Change ${number}`,
  html_url: `https://github.com/CasHil/${repo}/pull/${number}`,
  repository_url: `https://api.github.com/repos/CasHil/${repo}`,
  pull_request: { merged_at },
});

const doubletakeRuns = [
  run(1, null),
  run(1, "failure", { name: "Other" }),
  run(2, "failure"),
  run(2, "success", { name: "Other" }),
  run(3, "success"),
  run(3, "failure"),
  run(3, "failure", { head_sha: "an older commit", name: "Other" }),
  run(4, "cancelled"),
];

const answers: Record<string, unknown> = {
  "is:open": { items: [1, 2, 3, 4, 5].map((number) => pull(number, "doubletake")).concat(pull(3, "blog")) },
  "is:merged": {
    items: [pull(7, "doubletake", minutesAgo(26 * 60)), pull(8, "doubletake", minutesAgo(120)), pull(9, "blog", minutesAgo(5))],
  },
  "/doubletake/": { workflow_runs: doubletakeRuns },
};

const github = vi.fn<(url: string, options?: RequestInit) => Promise<Response>>();

function answer(url: string) {
  const key = Object.keys(answers).find((part) => decodeURIComponent(url).includes(part));
  return Promise.resolve(Response.json(key === undefined ? { workflow_runs: [] } : answers[key]));
}

function open(hostname = "cashil.dev") {
  vi.stubGlobal("location", { hostname, search: "", pathname: "/how-i-work" });
  return render(
    <LanguageProvider>
      <HowIWork />
    </LanguageProvider>,
  );
}

function station(container: HTMLElement, id: string) {
  const found = container.querySelector<HTMLElement>(`[data-station="${id}"]`);
  assert.exists(found);
  return found;
}

beforeEach(() => {
  localStorage.setItem("lang", "en");
  vi.spyOn(Date, "now").mockReturnValue(NOW);
  github.mockReset().mockImplementation(answer);
  vi.stubGlobal("fetch", github);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("every open change stands at the station its latest checks put it at", async () => {
  const { container } = open();
  await screen.findByText(copy.status.loaded, { exact: false });
  expect(station(container, "build")).toHaveTextContent("1 being repaired");
  expect(station(container, "check")).toHaveTextContent("1 being checked");
  expect(station(container, "compare")).toHaveTextContent("1 passed, not merged yet");
  expect(station(container, "live")).toHaveTextContent("2 merged in the last 24 hours");
  expect(numbers()).toHaveTextContent("Another 3 are open without a recent check.");
  expect(station(container, "live").querySelectorAll("[data-change]")).toHaveLength(4);
  expect(station(container, "idea").querySelectorAll("[data-change]")).toHaveLength(0);
});

test("a project shows its main checks, oldest first, and its latest merged change", async () => {
  open();
  await screen.findByText(copy.status.loaded, { exact: false });
  const row = screen.getByRole("heading", { name: "Doubletake" }).closest("article");
  assert.exists(row);
  const bars = [...row.querySelectorAll("[data-check]")].map((bar) => bar.getAttribute("data-check"));
  expect(bars).toEqual(["failed", "passed", "failed", "running"]);
  expect(row).toHaveTextContent("1 of the last 3 finished runs passed, and a run typically takes 3 min.");
  expect(row).toHaveTextContent("Latest change, 2 hours ago: Change 8");
  expect(within(row).getByRole("link", { name: "Change 8" })).toHaveAttribute("href", "https://github.com/CasHil/doubletake/pull/8");
});

test("GitHub is asked about the five public projects only, without anything about the visitor", async () => {
  open();
  await screen.findByText(copy.status.loaded, { exact: false });
  const urls = github.mock.calls.map(([url]) => decodeURIComponent(url).replaceAll("+", " "));
  const asked = new Set(urls.flatMap((url) => [...url.matchAll(/CasHil\/([\w.-]+)/g)].map((match) => match[1])));
  expect([...asked].toSorted()).toEqual(["blog", "cashil.dev", "doubletake", "informatica", "olaf-rs"]);
  for (const [, options] of github.mock.calls) expect(options).toEqual({ credentials: "omit", referrerPolicy: "no-referrer" });
});

test("when GitHub refuses, the page says so and keeps its story", async () => {
  github.mockResolvedValue(new Response("", { status: 403 }));
  open();
  expect(await screen.findByText(/so the numbers are missing/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: copy.stations.compare.name })).toBeInTheDocument();
  expect(screen.queryByText(/being checked/)).toBeNull();
});

test("the numbers refresh when the visitor comes back after a while, and stay when that fails", async () => {
  open();
  await screen.findByText(copy.status.loaded, { exact: false });
  fireEvent(document, new Event("visibilitychange"));
  expect(github).toHaveBeenCalledTimes(7);
  vi.mocked(Date.now).mockReturnValue(NOW + 3 * 60_000);
  github.mockResolvedValue(new Response("", { status: 403 }));
  fireEvent(document, new Event("visibilitychange"));
  expect(github).toHaveBeenCalledTimes(14);
  await waitFor(() => expect(numbers()).toHaveTextContent(copy.status.loaded));
});

test("on a preview the numbers wait for the visitor's first input", async () => {
  open("pr-1.example.dev");
  expect(screen.getByText(copy.status.waiting)).toBeInTheDocument();
  expect(github).not.toHaveBeenCalled();
  fireEvent.scroll(window);
  fireEvent.pointerDown(window);
  expect(await screen.findByText(copy.status.loaded, { exact: false })).toBeInTheDocument();
  expect(github).toHaveBeenCalledTimes(7);
});

test.each([
  [0, "this minute"],
  [59, "59 minutes ago"],
  [60, "1 hour ago"],
  [25 * 60, "yesterday"],
])("%s minutes ago reads as %s", (minutes, words) => {
  expect(ago(NOW - minutes * 60_000, NOW, "en")).toBe(words);
});
