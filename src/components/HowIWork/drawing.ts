import type { PhaseId } from "../../i18n/types";
import type { TrackPhase } from "./phases";

const MIDDLE = 270;
const BOTTOM = 590;

export interface Moment {
  start: number;
  lasts: number;
}

export interface Line extends Partial<Moment> {
  phase: PhaseId;
  path: string;
}

export interface Stop {
  phase: PhaseId;
  x: number;
  y: number;
  start?: number;
}

export const TRACK_HEIGHTS: Record<TrackPhase, number[]> = {
  build: [180, 240, 300, 360],
  test: [150, 200, 250, 300, 350, 400],
  review: [190, 270, 350],
};

export const TRACK_LABELS: Record<TrackPhase, number> = { build: 330, test: 618, review: 903 };

const TRACK_ENDS: Record<TrackPhase, [from: number, straight: number, stop: number, to: number]> = {
  build: [255, 325, 500, 555],
  test: [555, 612, 800, 850],
  review: [850, 900, 1090, 1120],
};

const CHECK_SECONDS = [195, 109, 9, 6, 143, 76];
const checkTime = (seconds: number) => 0.5 + seconds * 0.013;

export const FIRST_TRY = { start: 5.2, lasts: 1.6, fades: 3.2 };
const SECOND_TRY = 10.1;
const READER = 5;
const ANSWERED = 0.5;

export const firstTry = CHECK_SECONDS.map((seconds, track) => ({
  track,
  lasts: Math.min(FIRST_TRY.lasts, checkTime(seconds)),
  finishes: seconds <= 76,
  foundProblems: seconds === 76,
}));

function trackMoments(phase: TrackPhase, track: number): [Moment, Moment] | [] {
  if (phase === "test") return [{ start: SECOND_TRY, lasts: track === READER ? ANSWERED : checkTime(CHECK_SECONDS[track] ?? 0) }, { start: 13.2, lasts: 0.6 }];
  if (track > 0) return [];
  return phase === "build" ? [{ start: 3.2, lasts: 1.5 }, { start: 4.7, lasts: 0.5 }] : [{ start: 13.8, lasts: 1.5 }, { start: 15.3, lasts: 0.4 }];
}

export function trackPath(phase: TrackPhase, y: number): [way: string, back: string] {
  const [from, straight, stop, to] = TRACK_ENDS[phase];
  const bend = (from + straight) / 2;
  const unbend = (stop + to) / 2;
  return [
    `M${from} ${MIDDLE}C${bend} ${MIDDLE} ${bend} ${y} ${straight} ${y}H${stop}`,
    `M${stop} ${y}C${unbend} ${y} ${unbend} ${MIDDLE} ${to} ${MIDDLE}`,
  ];
}

const tracks: TrackPhase[] = ["build", "test", "review"];

const trackLines = tracks.flatMap((phase) =>
  TRACK_HEIGHTS[phase].flatMap((y, track): Line[] => {
    const [way, back] = trackPath(phase, y);
    const [there, on] = trackMoments(phase, track);
    return [{ phase, path: way, ...there }, { phase, path: back, ...on }];
  }),
);

const trackStops = tracks.flatMap((phase) =>
  TRACK_HEIGHTS[phase].map((y, track): Stop => {
    const [there] = trackMoments(phase, track);
    const stop = { phase, x: TRACK_ENDS[phase][2], y };
    return there ? { ...stop, start: there.start + there.lasts } : stop;
  }),
);

export const LINES: Line[] = [
  { phase: "plan", path: `M30 ${MIDDLE}H150`, start: 1.4, lasts: 0.9 },
  { phase: "design", path: `M150 ${MIDDLE}H255`, start: 2.3, lasts: 0.9 },
  ...trackLines,
  { phase: "deploy", path: `M1120 ${MIDDLE}H1140Q1170 ${MIDDLE} 1170 300V345`, start: 15.7, lasts: 0.9 },
  { phase: "maintain", path: `M1170 360V560Q1170 ${BOTTOM} 1140 ${BOTTOM}H790`, start: 17.7, lasts: 1.5 },
  { phase: "maintain", path: `M790 ${BOTTOM}H705V446`, start: 19.2, lasts: 1.2 },
  { phase: "rules", path: `M705 ${BOTTOM}H400`, start: 20.4, lasts: 0.9 },
  { phase: "rules", path: `M400 ${BOTTOM}H315Q285 ${BOTTOM} 285 560V406`, start: 21.3, lasts: 1.1 },
];

export const STOPS: Stop[] = [
  { phase: "plan", x: 30, y: MIDDLE, start: 1.4 },
  { phase: "design", x: 150, y: MIDDLE, start: 2.3 },
  ...trackStops,
  { phase: "deploy", x: 1170, y: 345, start: 16.6 },
  { phase: "maintain", x: 790, y: BOTTOM, start: 19.2 },
  { phase: "rules", x: 400, y: BOTTOM, start: 21.3 },
];

export const ARROWS: Stop[] = [
  { phase: "maintain", x: 705, y: 416, start: 20.4 },
  { phase: "rules", x: 285, y: 376, start: 22.4 },
];

export const WAY_BACK = { path: "M850 248V130Q850 112 832 112H518Q500 112 500 130V150", start: 7.8, lasts: 1.6 };

export const SECOND_VERSION = { path: trackPath("build", 180)[1], start: 9.5, lasts: 0.6 };

export const CAPTION_STARTS = [1.4, 2.3, 4.7, 6.9, 9.6, 13.2, 13.8, 16.6, 19.2, 23.4];

export const COLUMNS = [
  { x: 106, bottom: 250 },
  { x: 268, bottom: 250 },
  { x: 563, bottom: 430 },
  { x: 856, bottom: 430 },
  { x: 1038, bottom: 66 },
];

export const BUTTONS: Record<PhaseId, { x: number; y: number; width: number }> = {
  plan: { x: 0, y: 10, width: 106 },
  design: { x: 118, y: 10, width: 148 },
  build: { x: 280, y: 10, width: 275 },
  test: { x: 575, y: 10, width: 275 },
  review: { x: 868, y: 10, width: 168 },
  deploy: { x: 1050, y: 10, width: 150 },
  maintain: { x: 770, y: 610, width: 270 },
  rules: { x: 380, y: 610, width: 310 },
};

export const SIZE = { width: 1200, height: 670 };
