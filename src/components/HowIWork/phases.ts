import type { PhaseId, RepoCheckId } from "../../i18n/types";
import { DOUBLETAKE_URL } from "../common/links";

const SITE_REPO = "https://github.com/CasHil/cashil.dev";

export const EXAMPLE_URL = `${SITE_REPO}/pull/174`;

export const PHASES: PhaseId[] = ["plan", "design", "build", "test", "review", "deploy", "maintain", "rules"];

export const PHASE_LINKS: Partial<Record<PhaseId, string>> = {
  review: DOUBLETAKE_URL,
  deploy: EXAMPLE_URL,
  maintain: `${SITE_REPO}/pull/175`,
  rules: `${SITE_REPO}/blob/main/AGENTS.md`,
};

export const REPO_NAMES = ["cashil.dev", "Blog", "Informatica", "Olaf", "Doubletake"];

export const REPO_CHECKS: Record<RepoCheckId, boolean[]> = {
  tests: [true, true, true, true, true],
  description: [true, true, true, true, false],
  pinned: [true, true, true, true, false],
  filmed: [true, true, true, true, false],
  agent: [true, true, true, true, true],
  mutation: [true, true, true, true, false],
};

export type TrackPhase = "build" | "test" | "review";

export const hasTracks = (phase: PhaseId): phase is TrackPhase => phase === "build" || phase === "test" || phase === "review";

export const isOnRoute = (phase: TrackPhase, track: number) => phase === "test" || track === 0;

export const TALKED_OVER = 2;

export const TIMED_MOMENTS: Partial<Record<PhaseId, number[]>> = { build: [2], test: [3, 4, 5], review: [6], deploy: [7], maintain: [8] };
