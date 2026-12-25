import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { assert } from "vitest";
import { LanguageProvider } from "../../context/LanguageContext";
import { translations } from "../../i18n/translations";
import HowIWork from "./HowIWork";
import { CAPTION_STARTS, LINES, TRACK_HEIGHTS } from "./drawing";
import { PHASES, PHASE_LINKS } from "./phases";

const NOW = Date.parse("2026-01-10T12:00:00Z");
const copy = translations.en.howIWork;
const minutesAgo = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

const run = (pull: number, conclusion: string | null, rest: object = {}) => ({
  name: "Check",
  head_sha: `commit-of-${pull}`,
  status: conclusion === null ? "in_progress" : "completed",
  conclusion,
  pull_requests: [{ number: pull }],
  ...rest,
});

const pull = (number: number, repo: string, merged_at: string | null = null) => ({
  number,
  repository_url: `https://api.github.com/repos/CasHil/${repo}`,
  pull_request: { merged_at },
});

const answers: Record<string, unknown> = {
  "is:open": { items: [1, 2, 3, 4, 5].map((number) => pull(number, "doubletake")).concat(pull(3, "blog")) },
  "is:merged": {
    items: [pull(7, "doubletake", minutesAgo(26 * 60)), pull(8, "doubletake", minutesAgo(120)), pull(9, "blog", minutesAgo(5)), pull(10, "blog", minutesAgo(1))],
  },
  "/doubletake/": {
    workflow_runs: [
      run(1, null),
      run(1, "failure", { name: "Other" }),
      run(2, "failure"),
      run(2, "success", { name: "Other" }),
      run(3, "success"),
      run(3, "failure"),
      run(3, "failure", { head_sha: "an older commit", name: "Other" }),
      run(4, "cancelled"),
      run(5, "timed_out"),
    ],
  },
};

const scrolled = vi.fn<() => void>();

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

function panel(phase: string) {
  const found = document.querySelector<HTMLElement>(`#phase-${phase}`);
  assert.exists(found);
  return found;
}

const animationEnds = () => new Event("webkitAnimationEnd", { bubbles: true });

const mapButton = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });

beforeEach(() => {
  Element.prototype.scrollIntoView = scrolled.mockReset();
  localStorage.setItem("lang", "en");
  vi.spyOn(Date, "now").mockReturnValue(NOW);
  github.mockReset().mockImplementation(answer);
  vi.stubGlobal("fetch", github);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("the phases say what is happening in the public repos now", async () => {
  open();
  await waitFor(() => expect(panel("build")).toHaveTextContent("Open changes in five public repos: 6."));
  expect(panel("test")).toHaveTextContent("Checks running: 1. Failed: 2.");
  expect(panel("deploy")).toHaveTextContent("Merged in the last 24 hours: 3.");
  expect(panel("plan")).not.toHaveTextContent(copy.labels.now);
});

test("a phase on the map opens its part of the story, brings it into view, and closes again", () => {
  open();
  expect(panel("test")).toBeVisible();
  expect(mapButton("Test")).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(mapButton("Review"));
  expect(panel("review")).toBeVisible();
  expect(panel("test")).not.toBeVisible();
  expect(mapButton("Test")).toHaveAttribute("aria-expanded", "false");
  expect(scrolled).toHaveBeenCalledOnce();
  expect(within(panel("review")).getByRole("link", { name: "Doubletake on GitHub" })).toHaveAttribute("href", "https://github.com/CasHil/doubletake");
  fireEvent.click(mapButton("Review"));
  expect(panel("review")).not.toBeVisible();
  expect(scrolled).toHaveBeenCalledOnce();
});

test("pointing at a phase fades the other phases, and leaving brings them back", () => {
  const { container } = open();
  const faded = () => [...container.querySelectorAll(".phase")].filter((phase) => phase.getAttribute("opacity") === "0.3").length;
  fireEvent.pointerEnter(mapButton("Build"));
  expect(faded()).toBe(PHASES.length - 1);
  fireEvent.pointerLeave(mapButton("Build"));
  expect(faded()).toBe(0);
});

test("the replay pauses, goes on, and starts over once its last caption is there", () => {
  const { container } = open();
  const playback = () => container.querySelector("[data-playback]")?.getAttribute("data-playback");
  const captions = () => [...container.querySelectorAll(".captions li")];
  fireEvent.click(screen.getByRole("button", { name: copy.replay.pause }));
  expect(playback()).toBe("paused");
  fireEvent.click(screen.getByRole("button", { name: copy.replay.resume }));
  expect(playback()).toBe("playing");
  const [first, last] = [captions().at(0), captions().at(-1)];
  assert.exists(first);
  assert.exists(last);
  fireEvent(first, animationEnds());
  expect(playback()).toBe("playing");
  fireEvent(last, animationEnds());
  expect(playback()).toBe("done");
  fireEvent.click(screen.getByRole("button", { name: copy.replay.play }));
  expect(playback()).toBe("playing");
  expect(last).not.toBeInTheDocument();
});

test("the route of the change has no gaps: every part starts when one before it ends", () => {
  const moments = LINES.flatMap(({ start, lasts }) => (start === undefined || lasts === undefined ? [] : [{ start, end: start + lasts }]));
  const ordered = moments.toSorted((a, b) => a.start - b.start);
  expect(ordered).toHaveLength(LINES.length - 2 * (TRACK_HEIGHTS.build.length - 1) - 2 * (TRACK_HEIGHTS.review.length - 1));
  expect(CAPTION_STARTS).toEqual(CAPTION_STARTS.toSorted((a, b) => a - b));
  expect(CAPTION_STARTS.at(-1)).toBeGreaterThan(Math.max(...moments.map(({ end }) => end)));
});

test.each(Object.entries(translations))("the drawing has a name for every track, caption and link (%s)", (_language, { howIWork }) => {
  for (const phase of ["build", "test", "review"] as const) expect(howIWork.tracks[phase]).toHaveLength(TRACK_HEIGHTS[phase].length);
  expect(howIWork.story).toHaveLength(CAPTION_STARTS.length);
  for (const phase of PHASES) expect(Boolean(howIWork.phases[phase].link)).toBe(phase in PHASE_LINKS);
});

test("on a phone every phase folds open under its own heading, with its tracks and minutes under it", () => {
  const { container } = open();
  const folds = [...container.querySelectorAll("details")];
  expect(folds.map((fold) => fold.querySelector("summary h2")?.textContent)).toEqual(PHASES.map((phase) => copy.phases[phase].name));
  expect(folds.every((fold) => !fold.open)).toBe(true);
  const test = folds[3]?.parentElement;
  expect(test).toHaveTextContent("Before and after, filmed");
  expect(test).toHaveTextContent("8 minEverything passes.");
  expect(folds[0]?.querySelector("summary")).toHaveTextContent("I ask for a better menu on phones.");
  expect(folds[3]).toHaveTextContent("Fixed versionsnot Doubletake");
});

test("GitHub is asked about the five public projects only, without anything about the visitor", async () => {
  open();
  await waitFor(() => expect(panel("build")).toHaveTextContent("repos: 6."));
  const urls = github.mock.calls.map(([url]) => decodeURIComponent(url).replaceAll("+", " "));
  const asked = new Set(urls.flatMap((url) => [...url.matchAll(/CasHil\/([\w.-]+)/g)].map((match) => match[1])));
  expect([...asked].toSorted()).toEqual(["blog", "cashil.dev", "doubletake", "informatica", "olaf-rs"]);
  for (const [, options] of github.mock.calls) expect(options).toEqual({ credentials: "omit", referrerPolicy: "no-referrer" });
});

test("when GitHub refuses, the page says so and keeps its story", async () => {
  github.mockResolvedValue(new Response("", { status: 403 }));
  open();
  await waitFor(() => expect(panel("test")).toHaveTextContent("so the numbers are missing"));
  expect(panel("test")).toHaveTextContent("The second agent found two problems");
});

test("the numbers refresh when the visitor comes back after a while, and stay when that fails", async () => {
  open();
  await waitFor(() => expect(panel("build")).toHaveTextContent("repos: 6."));
  fireEvent(document, new Event("visibilitychange"));
  expect(github).toHaveBeenCalledTimes(7);
  vi.mocked(Date.now).mockReturnValue(NOW + 3 * 60_000);
  github.mockResolvedValue(new Response("", { status: 403 }));
  fireEvent(document, new Event("visibilitychange"));
  expect(github).toHaveBeenCalledTimes(14);
  await waitFor(() => expect(panel("build")).toHaveTextContent("repos: 6."));
});

test("on a preview the numbers wait for the visitor's first input", async () => {
  open("pr-1.example.dev");
  expect(panel("build")).toHaveTextContent(copy.now.waiting);
  expect(github).not.toHaveBeenCalled();
  fireEvent.scroll(window);
  fireEvent.pointerDown(window);
  await waitFor(() => expect(panel("build")).toHaveTextContent("repos: 6."));
  expect(github).toHaveBeenCalledTimes(7);
});
