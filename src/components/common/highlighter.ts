// The marker is drawn like a real chisel-tip highlighter on paper:
//
// - the tip lands at an angle, and the felt, held still for a moment, leaves a
//   darker pool of ink along that first edge;
// - the band is not a ruler line: it bows a little with the wrist, its width
//   breathes with the pressure, and its edges are slightly ragged where the ink
//   wicks into the paper fibres;
// - as fluorescent ink dries it gathers at the edges, so the rims are a shade
//   darker than the middle;
// - the felt leaves faint lines along the stroke, darker and drier ones;
// - where the tip pauses before it lifts there is a thin darker line, and a
//   quick flick runs dry and breaks up into a few fingers instead;
// - a second pass multiplies with the first, so the overlap is darker.
//
// Each phrase gets one of a few strokes, picked from its text, and the small
// irregularities are seeded by the text too: a phrase always looks the same,
// and no two phrases look exactly alike.
//
// A stroke is three images: the two ends at a fixed width, and the band between
// them stretched to the phrase. Every fill is opaque (the ink already
// multiplied with the page colour, the darker shades on top of it), so the
// pieces can overlap by a pixel without a seam, and the words always sit on
// top of the ink at full contrast.

interface Pass {
  /** Top and bottom of the band where it meets the start and the end piece, in a 40-unit height. */
  top: [number, number];
  bottom: [number, number];
  /** How far the band sags in the middle (the arc of the wrist), in units. */
  bow: number;
  /** Where the angled start meets the top and the bottom, in a 20-unit end piece. */
  start: [number, number];
  /** Where the end meets the top and the bottom, in a 20-unit end piece. */
  end: [number, number];
  /** A clean lift with a darker line where the tip paused, or a quick flick that runs dry. */
  lift: "pause" | "dry";
}

export const strokes = {
  /** One steady pass, a little low, rising as the hand moves right. */
  single: [{ top: [7, 5], bottom: [37, 35.5], bow: 0.8, start: [12, 2], end: [18, 8], lift: "pause" }],
  /** Two passes, the second lower and shorter: the overlap is darker. */
  double: [
    { top: [4, 3.5], bottom: [30, 29], bow: -0.6, start: [11, 1.5], end: [18.5, 9], lift: "pause" },
    { top: [14, 12], bottom: [38.5, 37], bow: 0.7, start: [17, 9], end: [11, 4], lift: "dry" },
  ],
  /** A thinner, lower swipe, quicker and less careful: it runs dry at the end. */
  quick: [{ top: [12, 9], bottom: [38.5, 36], bow: 1.2, start: [12, 3], end: [19, 13], lift: "dry" }],
} satisfies Record<string, Pass[]>;

export type StrokeName = keyof typeof strokes;
const names = Object.keys(strokes) as StrokeName[];

/** Where the words sit in each piece, in its own units: the ink has to cover them there. */
export const wordsIn = {
  /** Text starts this far into the start piece (padding 0.3em of a 0.45em piece). */
  start: 13,
  /** Text ends this far into the end piece (padding 0.3em of a 0.45em piece). */
  end: 7,
  /**
   * On indigo the stroke stops close to the last letter, so punctuation after
   * it stays on the panel: the end piece is 0.28em with 0.1em padding (index.css).
   */
  endOnInk: 12,
  /** On indigo the words are dark, so the first pass reaches at least from top to bottom. */
  top: 3,
  bottom: 37,
};

type RGB = [number, number, number];

interface Ink {
  base: string;
  /** The edge where the tip lands, and the line where it pauses before lifting. */
  pool: string;
  /** The rims, where drying ink gathers. */
  rim: string;
  /** Where two passes overlap. */
  overlap: string;
  /** Darker and drier lines along the stroke. */
  streakDark: string;
  streakDry: string;
  /** How ragged the edges are, in units. */
  rough: number;
  /** On a dark ground a see-through edge turns muddy, so what sticks out of the stroke stays solid. */
  dark: boolean;
}

const hex = ([r, g, b]: RGB) => "#" + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");

/** The ink multiplied onto paper `n` times: a highlighter is a filter, so layers darken. */
function multiply(paper: RGB, filter: RGB, n: number): string {
  return hex(paper.map((c, i) => c * (filter[i] / 255) ** n) as RGB);
}

/** `depth` tones the shades down where the ink is already saturated. */
function inkOn(paper: RGB, filter: RGB, depth: number, rough: number, dark: boolean): Ink {
  const shade = (n: number) => multiply(paper, filter, 1 + (n - 1) * depth);
  return {
    base: shade(1),
    pool: shade(1.5),
    rim: shade(1.3),
    overlap: shade(1.75),
    streakDark: shade(1.3),
    streakDry: shade(0.55),
    rough,
    dark,
  };
}

/** Sunflower ink on the cream page (#FBF7EC). */
export const onPaper = inkOn([251, 247, 236], [255, 222, 112], 1, 1, false);
/** On indigo and in the dark theme the words turn dark, so the ink is the full sunflower. */
export const onInk = inkOn([255, 255, 255], [242, 183, 5], 0.5, 1.2, true);

/** A small seeded random generator, so a phrase always gets the same irregularities. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(text: string) {
  let h = 0;
  for (const char of text) h = (h * 37 + char.charCodeAt(0)) >>> 0;
  return h;
}

/** A smooth wobble along the stroke, between -1 and 1. */
function wobble(rand: () => number) {
  const waves = [1.3, 3.1, 7.3].map((f, i) => ({ f, phase: rand() * Math.PI * 2, a: [0.5, 0.32, 0.18][i] }));
  return (t: number) => waves.reduce((sum, w) => sum + w.a * Math.sin(w.f * Math.PI * 2 * t + w.phase), 0);
}

const r1 = (n: number) => Math.round(n * 10) / 10;
type Point = [number, number];
const path = (points: Point[]) => "M" + points.map(([x, y]) => `${r1(x)} ${r1(y)}`).join("L") + "Z";
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface Edges {
  /** Top and bottom of a pass at a point, with its irregularities. */
  top: number;
  bottom: number;
}

/** Keeps the dark words covered on indigo: the first pass's edges stay outside them. */
function guard(e: Edges, cover: boolean): Edges {
  if (!cover) return e;
  return { top: clamp(e.top, 0.2, wordsIn.top), bottom: clamp(e.bottom, wordsIn.bottom, 39.8) };
}

function svg(width: number, defs: string, body: string) {
  const markup = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${width} 40' preserveAspectRatio='none'><defs>${defs}</defs>${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(markup)}")`;
}

/** A gradient along x that fades a streak in and out, so it never ends at a hard line. */
function fade(id: string, colour: string, stops: [number, number][]) {
  return `<linearGradient id='${id}'>${stops.map(([o, a]) => `<stop offset='${r1(o * 100)}%' stop-color='${colour}' stop-opacity='${r1(a * 100) / 100}'/>`).join("")}</linearGradient>`;
}

interface Piece {
  defs: string[];
  shapes: string[];
}

/** Draws every pass of a stroke into the start piece, the band and the end piece. */
function draw(passes: Pass[], ink: Ink, seed: number, cover: boolean) {
  const start: Piece = { defs: [], shapes: [] };
  const end: Piece = { defs: [], shapes: [] };
  const band: Piece = { defs: [], shapes: [] };

  passes.forEach((pass, index) => {
    const rand = random(seed + index * 7919);
    const covers = cover && index === 0;
    const wobbleTop = wobble(rand);
    const wobbleBottom = wobble(rand);
    const pressure = wobble(rand);
    const jitter = () => (rand() - 0.5) * 0.18;
    const fill = index === 0 ? ink.base : ink.overlap;
    // On indigo the first pass is widened to cover the dark words.
    const top: [number, number] = covers ? [Math.min(pass.top[0], 1.6), Math.min(pass.top[1], 1.4)] : pass.top;
    const bottom: [number, number] = covers ? [Math.max(pass.bottom[0], 38.4), Math.max(pass.bottom[1], 38.6)] : pass.bottom;

    // The band, in a 200-unit width that is stretched to the phrase. Its
    // irregularities fade out towards both joins, so the pieces meet exactly.
    const steps = 48;
    const bandEdges: Edges[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const settle = Math.min(1, t / 0.08, (1 - t) / 0.08);
      const sag = pass.bow * Math.sin(Math.PI * t);
      const squeeze = 0.5 * pressure(t) * settle;
      bandEdges.push(
        guard(
          {
            top: lerp(top[0], top[1], t) + sag + squeeze + settle * ink.rough * (0.7 * wobbleTop(t) + jitter()),
            bottom: lerp(bottom[0], bottom[1], t) + sag - squeeze + settle * ink.rough * (0.7 * wobbleBottom(t) + jitter()),
          },
          covers
        )
      );
    }
    const xs = bandEdges.map((_, i) => (200 * i) / steps);
    const bandOutline = path([
      ...bandEdges.map((e, i): Point => [xs[i], e.top]),
      ...bandEdges.map((e, i): Point => [xs[i], e.bottom]).reverse(),
    ]);

    // The start piece: 20 units, joining the band at x = 20.
    const joinStart = bandEdges[0];
    const startEdge: Point[] = [];
    const bulge = 1 + rand() * 1.2;
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const x = lerp(pass.start[0], pass.start[1], u) - bulge * Math.sin(Math.PI * u) + (rand() - 0.5) * 0.6;
      startEdge.push([x, lerp(joinStart.top, joinStart.bottom, u)]);
    }
    // The edges of an end piece: straight on from the band, more irregular
    // further from the join. Where the words are, the first pass on indigo
    // still covers them.
    const capEdge = (x0: number, x1: number, y: number, side: "top" | "bottom", away: (x: number) => number, inWords: (x: number) => boolean) => {
      const out: Point[] = [];
      for (let i = 0; i <= 6; i++) {
        const x = lerp(x0, x1, i / 6);
        const raw = y + away(x) * (rand() - 0.5) * 0.5 * ink.rough;
        const e = guard({ top: raw, bottom: raw }, covers && inWords(x));
        out.push([x, side === "top" ? e.top : e.bottom]);
      }
      return out;
    };
    const inStartWords = (x: number) => x > wordsIn.start - 1;
    const inEndWords = (x: number) => x < (covers ? wordsIn.endOnInk : wordsIn.end) + 1;
    // Near the start the edges round off a little: the felt corner is soft.
    const roundTop = (x: number) => 0.9 * Math.max(0, 1 - (x - pass.start[0]) / 3);
    const startOutline = path([
      [21, joinStart.top],
      ...capEdge(20, pass.start[0] + 1, joinStart.top, "top", (x) => (20 - x) / 20, inStartWords).map(([x, y]): Point => [x, y + roundTop(x)]),
      ...startEdge,
      ...capEdge(pass.start[1] + 1, 20, joinStart.bottom, "bottom", (x) => (20 - x) / 20, inStartWords),
      [21, joinStart.bottom],
    ]);
    // The pool: darker where the tip landed, fading into the stroke.
    const poolWidth = 2.2 + rand() * 1.5;
    const pool = path([...startEdge, ...startEdge.map(([x, y]): Point => [x + poolWidth + (rand() - 0.5) * 0.8, y]).reverse()]);
    const poolCore = path([...startEdge, ...startEdge.map(([x, y]): Point => [x + 0.9, y]).reverse()]);

    // The end piece: 20 units, joining the band at x = 0.
    const joinEnd = bandEdges[steps];
    const endShapes: string[] = [];
    let endOutline: string;
    // On indigo a dry, broken end reads as torn tape around the dark words,
    // so there the first pass always lifts cleanly.
    if (pass.lift === "pause" || covers) {
      const endEdge: Point[] = [];
      const lean = covers ? 0.3 : 0.6 + rand() * 0.8;
      const [endTop, endBottom] = covers ? [19.2, 14.2] : pass.end;
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const x = lerp(endTop, endBottom, u) + lean * Math.sin(Math.PI * u) + (rand() - 0.5) * 0.5;
        endEdge.push([x, lerp(joinEnd.top, joinEnd.bottom, u)]);
      }
      endOutline = path([
        [-1, joinEnd.top],
        ...capEdge(0, endTop - 0.5, joinEnd.top, "top", (x) => x / 20, inEndWords),
        ...endEdge,
        ...capEdge(endBottom - 0.5, 0, joinEnd.bottom, "bottom", (x) => x / 20, inEndWords),
        [-1, joinEnd.bottom],
      ]);
      // The tip paused before it lifted: a thin darker line along the end. On
      // a dark ground that line reads as a stray glyph, so it is left out there.
      if (!ink.dark) endShapes.push(
        `<path fill='${ink.pool}' fill-opacity='0.75' d='${path([...endEdge, ...endEdge.map(([x, y]): Point => [x - 1.1, y]).reverse()])}'/>`
      );
    } else {
      // A quick flick: the felt runs dry as it lifts, so the end breaks up
      // into strands of different lengths, longest a little below the middle.
      const solid = wordsIn.end + 2;
      const edge: Point[] = [];
      for (let i = 0; i <= 6; i++) {
        edge.push([solid + (rand() - 0.5) * 1.2, lerp(joinEnd.top, joinEnd.bottom, i / 6)]);
      }
      endOutline = path([
        [-1, joinEnd.top],
        ...capEdge(0, solid, joinEnd.top, "top", (x) => x / 20, inEndWords),
        ...edge,
        ...capEdge(solid, 0, joinEnd.bottom, "bottom", (x) => x / 20, inEndWords),
        [-1, joinEnd.bottom],
      ]);
      const height = joinEnd.bottom - joinEnd.top;
      const count = 3 + Math.floor(rand() * 3);
      let y = joinEnd.top + rand() * 1.5;
      for (let f = 0; f < count && y < joinEnd.bottom - 1; f++) {
        const h = Math.min((height / count) * (0.6 + rand() * 0.7), joinEnd.bottom - y);
        const middle = (y + h / 2 - joinEnd.top) / height;
        const reach = solid + 1.5 + (19.6 - solid - 1.5) * (0.45 + 0.55 * rand()) * (1 - Math.abs(middle - 0.6) * 0.9);
        const tip = y + h * (0.3 + rand() * 0.4);
        endShapes.push(
          `<path fill='${fill}' fill-opacity='${ink.dark ? 1 : r1(0.6 + rand() * 0.4)}' d='${path([
            [solid - 1.5, y],
            [lerp(solid, reach, 0.6), y + h * 0.05],
            [reach - 1.2, y + h * 0.2],
            [reach, tip],
            [reach - 1.2, y + h * 0.85],
            [lerp(solid, reach, 0.6), y + h * 0.95],
            [solid - 1.5, y + h],
          ])}'/>`
        );
        y += h + 0.5 + rand() * 1.4;
      }
    }

    // Faint lines the felt leaves along the band, darker and drier ones,
    // fading in and out so none of them ends at a hard line.
    const streaks = (piece: Piece, at: (f: number, x: number) => number) => {
      const count = 3 + Math.floor(rand() * 3);
      for (let s = 0; s < count; s++) {
        const id = `s${index}${s}`;
        const f = 0.15 + rand() * 0.7;
        const peak = 0.25 + rand() * 0.35;
        const colour = rand() < 0.5 ? ink.streakDark : ink.streakDry;
        piece.defs.push(
          fade(id, colour, [
            [0, 0],
            [0.15 + rand() * 0.2, peak],
            [0.45 + rand() * 0.15, peak * rand()],
            [0.7 + rand() * 0.15, peak],
            [1, 0],
          ])
        );
        const thick = 0.35 + rand() * 0.9;
        const [y0, y1] = [at(f, 0), at(f, 200)];
        piece.shapes.push(`<path fill='url(#${id})' d='${path([[0, y0], [200, y1], [200, y1 + thick], [0, y0 + thick]])}'/>`);
      }
    };

    // A pass in one piece: the ink, darker where it crosses the first pass, and
    // drying ink gathered towards the rims, so the middle is a little lighter.
    const paint = (piece: Piece, id: string, outline: string) => {
      piece.defs.push(
        `<clipPath id='${id}${index}'><path d='${outline}'/></clipPath>`,
        `<linearGradient id='g${id}${index}' x2='0' y2='1'><stop offset='0' stop-color='${ink.rim}' stop-opacity='0.7'/><stop offset='0.2' stop-color='${ink.rim}' stop-opacity='0'/><stop offset='0.8' stop-color='${ink.rim}' stop-opacity='0'/><stop offset='1' stop-color='${ink.rim}' stop-opacity='0.8'/></linearGradient>`
      );
      piece.shapes.push(`<path fill='${ink.base}' d='${outline}'/>`);
      if (index > 0) piece.shapes.push(`<path fill='${ink.overlap}' clip-path='url(#${id}0)' d='${outline}'/>`);
      piece.shapes.push(`<path fill='url(#g${id}${index})' d='${outline}'/>`);
    };
    const rim = (line: string, id: string) =>
      `<path fill='none' stroke='${ink.rim}' stroke-width='1' stroke-opacity='0.6' clip-path='url(#${id}${index})' d='${line}'/>`;

    paint(band, "b", bandOutline);
    const edgeLine = (side: "top" | "bottom") => "M" + bandEdges.map((e, i) => `${r1(xs[i])} ${r1(e[side])}`).join("L");
    band.shapes.push(rim(edgeLine("top"), "b"), rim(edgeLine("bottom"), "b"));
    streaks(band, (f, x) => lerp(lerp(top[0], bottom[0], f), lerp(top[1], bottom[1], f), x / 200));

    paint(start, "c", startOutline);
    // On a dark ground a thin dark line along the angled start or end reads as
    // a stray tick next to the word, so there the pool is only a soft shade.
    if (ink.dark) {
      start.shapes.push(`<path fill='${ink.pool}' fill-opacity='0.35' clip-path='url(#c${index})' d='${pool}'/>`);
    } else {
      start.shapes.push(
        `<path fill='${ink.pool}' fill-opacity='0.55' clip-path='url(#c${index})' d='${pool}'/>`,
        `<path fill='${ink.pool}' fill-opacity='0.9' clip-path='url(#c${index})' d='${poolCore}'/>`,
        rim(startOutline, "c")
      );
    }

    paint(end, "e", endOutline);
    end.shapes.push(...endShapes);
    if (!ink.dark) end.shapes.push(rim(endOutline, "e"));
  });

  return {
    start: svg(20, start.defs.join(""), start.shapes.join("")),
    end: svg(20, end.defs.join(""), end.shapes.join("")),
    band: svg(200, band.defs.join(""), band.shapes.join("")),
  };
}

/** Picks a stroke for a phrase. The same words always get the same stroke. */
export function strokeFor(text: string): StrokeName {
  return names[hash(text) % names.length];
}

/** The CSS custom properties `mark.marker` in index.css draws with. */
export function strokeStyle(name: StrokeName, text: string = name): Record<string, string> {
  const seed = hash(text);
  const paper = draw(strokes[name], onPaper, seed, false);
  const ink = draw(strokes[name], onInk, seed, true);
  return {
    "--hl-start": paper.start,
    "--hl-end": paper.end,
    "--hl-band": paper.band,
    "--hl-start-ink": ink.start,
    "--hl-end-ink": ink.end,
    "--hl-band-ink": ink.band,
  };
}
