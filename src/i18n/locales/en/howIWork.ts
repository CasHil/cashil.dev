import type { HowIWorkTranslations } from "../../types";

export const enHowIWork: HowIWorkTranslations = {
  title: "How I work",
  intro: "How a change gets from an idea to one of my own projects, with numbers that come straight from GitHub.",
  mapHeading: "From idea to live",
  stations: {
    idea: {
      name: "I say what I want",
      text: "I describe what should be different and what I'd check when it's done, often by voice from my phone.",
      count: "",
    },
    build: {
      name: "An agent builds it",
      text: "A coding agent makes the change and its tests on a separate branch. When a check fails, the change comes back here.",
      count: "{n} being repaired",
    },
    check: {
      name: "Checks look for mistakes",
      text: "Types, tests and pictures of the changed pages. Often an agent that didn't write the code reads it too.",
      count: "{n} being checked",
    },
    compare: {
      name: "I compare old and new",
      text: "When something looks different, I judge the pictures next to each other. I built Doubletake for this step.",
      count: "{n} passed, not merged yet",
    },
    live: {
      name: "It goes live",
      text: "Merging a change to a site publishes it. A job watches what follows, and undoes the merge when something breaks.",
      count: "{n} merged in the last 24 hours",
    },
  },
  status: {
    waiting: "The numbers are on their way from GitHub.",
    failed: "GitHub isn't answering right now, so the numbers are missing. Try again in an hour.",
    loaded: "Every dot is one change in the five projects below, as GitHub shows it now.",
  },
  quiet: "Another {n} are open without a recent check.",
  projectsHeading: "What I'm building",
  projectsLegend: "Every bar is one run of a project's main checks, oldest first. A taller bar took longer, a yellow one failed and a faded one is still running.",
  checks: "{passed} of the last {all} finished runs passed, and a run typically takes {minutes} min.",
  latest: "Latest change, {ago}:",
  rulesHeading: "The rules I stick to",
  rules: [
    "On my own projects I judge **what a change does**, and strict checks guard the code.",
    "A mistake that happens twice **becomes a check**, so nobody has to remember it.",
    "A change to this site that **nobody can see** merges by itself, once the checks and a second agent agree.",
    "Once a week a job **breaks the code on purpose**, to see whether a test notices.",
    "Agents never **loosen the checks** on their own: those changes wait for me.",
  ],
};
