import type { Hotspot, Pair } from './history.ts';

export const TITLE = 'Weekly upkeep: code that is hard to change';
const SHOWN = 3;

export interface Found {
  spots: Hotspot[];
  pairs: Pair[];
  drop: { from: number; to: number } | null;
}

const spotLine = ({ file, changes, levels }: Hotspot): string => `- \`${file}\`: ${changes} merges in 30 days, ${levels} levels of indentation`;

const pairLine = ({ files: [a, b], together, percent }: Pair): string => `- \`${a}\` and \`${b}\`: together in ${together} merges, ${percent}% of their average`;

function section(heading: string, ask: string, lines: string[]): string[] {
  if (lines.length === 0) return [];
  const rest = lines.length > SHOWN ? [`And ${lines.length - SHOWN} more, once these are done.`] : [];
  return [`## ${heading}`, ask, lines.slice(0, SHOWN).join('\n'), ...rest];
}

export function issueBody({ spots, pairs, drop }: Found): string | null {
  if (spots.length + pairs.length === 0 && !drop) return null;
  return [
    'Work for a quality run: one item per PR, the first one first. The next weekly run updates this list and closes it once it is empty.',
    ...section('Mutation score', 'The tests notice less than the last time. Start with the issue "Weekly mutation testing: changes no test catches". A new test says what the code has to do for whoever uses it. When no such reason exists, the code can go.', drop ? [`- From ${drop.from}% to ${drop.to}%`] : []),
    ...section('Hotspots', 'Code that is nested deeply and changes often. Split a file where the merges show that its parts change for different reasons.', spots.map(spotLine)),
    ...section('Files that change together', 'Neither file imports the other, so nothing says that they belong together. Give both one source for what they share, or move them next to each other.', pairs.map(pairLine)),
    '## Rules',
    [
      '- Behaviour stays the same, and the tests that prove it stay as they are. Code without tests gets them first, in a PR of its own.',
      '- The goal is code that is easier to change, not a lower number. Moving lines to another file without a clearer boundary is no fix.',
      '- Fine as it is? Add the file to `skips` in `upkeep/lib/repos.ts` in cashil.dev, with the reason.',
    ].join('\n'),
  ].join('\n\n');
}
