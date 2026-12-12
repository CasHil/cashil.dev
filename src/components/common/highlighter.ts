// The marker is drawn like a real chisel-tip highlighter: a flat band that sits a
// little low and rises as the hand moves right, ends cut at the angle of the tip,
// darker ink where the tip lands and lifts, and a darker overlap where a second
// pass crosses the first. Each phrase gets one of a few strokes, picked from its
// text, so a phrase always looks the same and a page shows a mix.
//
// A stroke is three images: the two chisel ends at a fixed width, and the band
// between them stretched to the phrase. The colours are opaque (the ink already
// mixed with the page colour), so the pieces can overlap without a seam.

interface Pass {
  /** Top and bottom of the band at its left and right end, in a 40-unit height. */
  top: [number, number];
  bottom: [number, number];
  /** Where the slanted start meets the top and the bottom, in a 20-unit end cap. */
  start: [number, number];
  /** Where the slanted end meets the top and the bottom, in a 20-unit end cap. */
  end: [number, number];
}

export const strokes = {
  /** One steady pass. */
  single: [{ top: [7, 5], bottom: [37, 35], start: [7, 2], end: [18, 13] }],
  /** Two passes, the second a little lower and shorter. */
  double: [
    { top: [4, 3], bottom: [30, 28], start: [6, 1], end: [19, 14] },
    { top: [12, 10], bottom: [38, 36], start: [14, 9], end: [11, 6] },
  ],
  /** A thinner, lower swipe, quicker and less careful. */
  low: [{ top: [14, 10], bottom: [39, 36], start: [9, 4], end: [19, 14] }],
} satisfies Record<string, Pass[]>;

export type StrokeName = keyof typeof strokes;
const names = Object.keys(strokes) as StrokeName[];

interface Ink {
  base: string;
  /** Where two passes overlap. */
  overlap: string;
  /** Where the tip lands and lifts off. */
  pool: string;
  /** The faint lines the felt tip leaves along the stroke. */
  streak: string;
}

/** Sunflower ink on the cream page. */
const onPaper: Ink = { base: "#F8D873", overlap: "#F2C33C", pool: "#F6D366", streak: "#F6D56C" };
/** Sunflower on indigo and in the dark theme, where the words turn dark. */
const onInk: Ink = { base: "#F2B705", overlap: "#DCA300", pool: "#EAAF00", streak: "#F6C21F" };

const polygon = (points: [number, number][], fill: string) =>
  `<polygon fill='${fill}' points='${points.map((p) => p.join(",")).join(" ")}'/>`;

function svg(width: number, body: string) {
  const markup = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${width} 40' preserveAspectRatio='none'>${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(markup)}")`;
}

/** On indigo the words are dark, so the first pass has to cover them from top to bottom. */
function coverWords(passes: Pass[]): Pass[] {
  const [first, ...rest] = passes;
  const top: [number, number] = [Math.min(first.top[0], 3), Math.min(first.top[1], 2)];
  const bottom: [number, number] = [Math.max(first.bottom[0], 38), Math.max(first.bottom[1], 37)];
  return [{ ...first, top, bottom }, ...rest];
}

function images(passes: Pass[], ink: Ink) {
  const fill = (index: number) => (index === 0 ? ink.base : ink.overlap);
  const start = passes
    .map((p, i) => {
      const [t, b] = [p.top[0], p.bottom[0]];
      const [st, sb] = p.start;
      return (
        polygon([[st, t], [21, t], [21, b], [sb, b]], fill(i)) +
        polygon([[st, t], [st + 4, t], [sb + 4, b], [sb, b]], i === 0 ? ink.pool : ink.overlap)
      );
    })
    .join("");
  const end = passes
    .map((p, i) => {
      const [t, b] = [p.top[1], p.bottom[1]];
      const [et, eb] = p.end;
      return (
        polygon([[-1, t], [et, t], [eb, b], [-1, b]], fill(i)) +
        polygon([[et - 4, t], [et, t], [eb, b], [eb - 4, b]], i === 0 ? ink.pool : ink.overlap)
      );
    })
    .join("");
  const band = passes
    .map((p, i) => {
      const streaks = [0.3, 0.62]
        .map((f) => {
          const y0 = p.top[0] + (p.bottom[0] - p.top[0]) * f;
          const y1 = p.top[1] + (p.bottom[1] - p.top[1]) * f;
          return polygon([[8, y0], [192, y1], [192, y1 + 1.2], [8, y0 + 1.2]], ink.streak);
        })
        .join("");
      return (
        polygon([[0, p.top[0]], [200, p.top[1]], [200, p.bottom[1]], [0, p.bottom[0]]], fill(i)) +
        (i === 0 ? streaks : "")
      );
    })
    .join("");
  return { start: svg(20, start), end: svg(20, end), band: svg(200, band) };
}

/** Picks a stroke for a phrase. The same words always get the same stroke. */
export function strokeFor(text: string): StrokeName {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return names[hash % names.length];
}

/** The CSS custom properties `mark.marker` in index.css draws with. */
export function strokeStyle(name: StrokeName): Record<string, string> {
  const paper = images(strokes[name], onPaper);
  const ink = images(coverWords(strokes[name]), onInk);
  return {
    "--hl-start": paper.start,
    "--hl-end": paper.end,
    "--hl-band": paper.band,
    "--hl-start-ink": ink.start,
    "--hl-end-ink": ink.end,
    "--hl-band-ink": ink.band,
  };
}
