import { basename, dirname } from 'node:path';

const MOST_FILES_IN_A_CHANGE = 30;
const FEWEST_CHANGES = 5;
const HOT = 1500;
const COUPLED_PERCENT = 50;

const CODE = /\.([cm]?[jt]sx?|vue|py|rs|java|sh)$/;
const TEST = /(^|\/)(tests?|fixtures)\/|[._]test\.|(^|\/)(tests\.ts$|test_)|Test\.java$|setupTests/;
const IMPORT = /\b(import|from|use|mod|require|source)\b/;

export type Sources = Map<string, string>;

export interface Hotspot {
  file: string;
  changes: number;
  levels: number;
  score: number;
}

export interface Pair {
  files: [string, string];
  together: number;
  percent: number;
}

export const isOwnCode = (file: string): boolean => CODE.test(file) && !TEST.test(file);

export function changesIn(log: string): string[][] {
  return log.split('\0').slice(1).map((entry) => [...new Set(entry.split('\n').slice(1).filter(Boolean))]);
}

function indentOf(line: string): number {
  const [space = ''] = /^[ \t]*/.exec(line) ?? [];
  return space.replaceAll('\t', '    ').length;
}

export function levelsOf(source: string): number {
  const indents = source.split('\n').filter((line) => line.trim()).map(indentOf).filter((indent) => indent > 0);
  const halfSteps = indents.filter((indent) => indent % 4 === 2).length;
  const step = halfSteps > indents.length / 10 ? 2 : 4;
  return Math.round(indents.reduce((sum, indent) => sum + indent, 0) / step);
}

function countChanges(changes: string[][], sources: Sources): Map<string, number> {
  const counts = new Map<string, number>();
  for (const file of changes.flat()) if (sources.has(file)) counts.set(file, (counts.get(file) ?? 0) + 1);
  return counts;
}

export function hotspots(changes: string[][], sources: Sources): Hotspot[] {
  return [...countChanges(changes, sources)]
    .map(([file, count]) => {
      const levels = levelsOf(sources.get(file) ?? '');
      return { file, changes: count, levels, score: count * levels };
    })
    .filter((spot) => spot.changes >= FEWEST_CHANGES && spot.score > HOT)
    .toSorted((a, b) => b.score - a.score);
}

function nameOf(file: string): string {
  const name = basename(file).replace(/\.\w+$/, '');
  return name === 'index' || name === 'mod' ? basename(dirname(file)) : name;
}

function imports(source: string, file: string): boolean {
  const name = new RegExp(`(^|[^\\w-])${nameOf(file).replaceAll(/[^\w-]/g, '\\$&')}([^\\w-]|$)`);
  return source.split('\n').some((line) => IMPORT.test(line) && name.test(line));
}

function pairsOf(files: string[]): [string, string][] {
  const sorted = files.toSorted();
  return sorted.flatMap((a, i) => sorted.slice(i + 1).map((b): [string, string] => [a, b]));
}

export function hiddenPairs(changes: string[][], sources: Sources): Pair[] {
  const small = changes.filter((files) => files.length <= MOST_FILES_IN_A_CHANGE);
  const counts = countChanges(small, sources);
  const together = new Map<string, Pair>();
  for (const files of small.flatMap((change) => pairsOf(change.filter((file) => sources.has(file))))) {
    const key = files.join('\0');
    const count = (together.get(key)?.together ?? 0) + 1;
    const average = files.reduce((sum, file) => sum + (counts.get(file) ?? 0), 0) / 2;
    together.set(key, { files, together: count, percent: Math.round((100 * count) / average) });
  }
  return [...together.values()]
    .filter((pair) => pair.together >= FEWEST_CHANGES && pair.percent >= COUPLED_PERCENT)
    .filter(({ files: [a, b] }) => !imports(sources.get(a) ?? '', b) && !imports(sources.get(b) ?? '', a))
    .toSorted((a, b) => b.percent - a.percent || b.together - a.together);
}
