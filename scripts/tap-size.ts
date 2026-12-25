const LEAST = 48;

export function tooSmallToTap(...sides: number[]): boolean {
  return Math.round(Math.min(...sides) * 100) / 100 < LEAST;
}
