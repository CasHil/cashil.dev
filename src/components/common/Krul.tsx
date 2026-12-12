// The goedkeuringskrul: the mark a Dutch teacher puts next to good work, most
// likely a 'g' for 'goed' written fast. One stroke: a quick diagonal up from
// the bottom left into a big tilted loop, back down across the diagonal, a small
// S and a flick to the right.
//
// It is drawn as a pen draws it: thin where the hand moves fast (the diagonal),
// heavier where it slows and turns (the top of the loop, the down stroke on its
// left, the bottom of the S), a small blot where the pen lands and a thin tail
// where it lifts off.

type Point = [number, number];

/** The centre line, in a 100 by 100 box, as cubic Bézier segments. */
export const KRUL_CENTRE_LINE =
  "M7 81 C28 69 52 55 70 40 C84 28 96 16 90 10 C84 4 64 14 50 25 C38 35 30 45 36 51 C41 55 55 53 65 56 C73 59 72 66 65 73 C58 80 53 86.5 59.5 88 C66 89.5 74 88.5 81 87";

const PEN_WIDTH = 6.8;

/** How heavy the line is at a fraction `s` of the way along it. */
function pressure(s: number) {
  const slows = (at: number, spread: number, extra: number) => extra * Math.exp(-(((s - at) / spread) ** 2));
  const lifts = s > 0.88 ? (s - 0.88) * 4 : 0;
  return 0.72 + slows(0, 0.02, 0.22) + slows(0.42, 0.08, 0.35) + slows(0.6, 0.06, 0.3) + slows(0.8, 0.05, 0.2) - lifts;
}

function centrePoints(d: string): Point[] {
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const points: Point[] = [[n[0], n[1]]];
  for (let i = 2; i < n.length; i += 6) {
    const [a, b, c, e]: Point[] = [points[points.length - 1], [n[i], n[i + 1]], [n[i + 2], n[i + 3]], [n[i + 4], n[i + 5]]];
    for (let k = 1; k <= 30; k++) {
      const t = k / 30;
      const u = 1 - t;
      const at = (j: 0 | 1) => u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t * t * t * e[j];
      points.push([at(0), at(1)]);
    }
  }
  return points;
}

/** The outline of the stroke: the centre line widened by the pressure, with round ends. */
function penOutline(d: string): string {
  const points = centrePoints(d);
  const along = [0];
  for (let i = 1; i < points.length; i++) {
    along.push(along[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const total = along[along.length - 1];
  const half = (i: number) => (PEN_WIDTH * pressure(along[i] / total)) / 2;
  const left: Point[] = [];
  const right: Point[] = [];
  points.forEach(([x, y], i) => {
    const [px, py] = points[Math.max(0, i - 1)];
    const [nx, ny] = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(nx - px, ny - py);
    const [dx, dy] = [(nx - px) / length, (ny - py) / length];
    left.push([x - dy * half(i), y + dx * half(i)]);
    right.push([x + dy * half(i), y - dx * half(i)]);
  });
  const roundEnd = ([x, y]: Point, [dx, dy]: Point, radius: number): Point[] => {
    const heading = Math.atan2(dy, dx);
    return Array.from({ length: 9 }, (_, k) => {
      const angle = heading + Math.PI / 2 - (Math.PI * (k + 1)) / 10;
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    });
  };
  const last = points.length - 1;
  const outline = [
    ...left,
    ...roundEnd(points[last], [points[last][0] - points[last - 1][0], points[last][1] - points[last - 1][1]], half(last)),
    ...right.reverse(),
    ...roundEnd(points[0], [points[0][0] - points[1][0], points[0][1] - points[1][1]], half(0)),
  ];
  return "M" + outline.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L") + "Z";
}

const outline = penOutline(KRUL_CENTRE_LINE);

/**
 * The teacher's approval next to the hero headline. It takes no room in the
 * line, so the headline wraps exactly as it would without it. Decoration only,
 * so screen readers skip it.
 */
export default function Krul() {
  return (
    <span aria-hidden="true" data-krul className="relative inline-block w-0 align-baseline">
      <svg viewBox="0 0 100 100" className="absolute left-[0.1em] bottom-[-0.28em] h-[1.15em] w-[1.15em] text-accent">
        <path d={outline} fill="currentColor" />
      </svg>
    </span>
  );
}
