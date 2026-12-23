import { BASELINE, isDoor, MANIFEST } from '../../scripts/doors.ts';

export type Audience = 'casper' | 'auto';

interface Repo {
  door: (file: string, change: Change) => boolean;
  outward: RegExp[];
  quiet: RegExp[];
}

const literal = (text: string): string => text.replace(/[.+?^${}()|[\]\\]/g, String.raw`\$&`);
const matchesGlob = (file: string, glob: string): boolean => new RegExp(`^${glob.split('*').map(literal).join('.*')}$`, 'is').test(file);
const among = (globs: string[], file: string): boolean => globs.some((glob) => matchesGlob(file, glob));

const COMPARED_SRC = /^src\/(?!components\/layout\/|index\.css$)/;
const BUILDS_THE_SITE = /^scripts\/(build-cv|generate-cv-tex|load-translations|prerender|site-data)\.ts$/;
const REPOS: Record<string, Repo> = {
  'CasHil/cashil.dev': {
    door: (file, { tightened, bumped }) => isDoor(file) && !(tightened && file === BASELINE) && !(bumped && file === MANIFEST),
    outward: [/^src\/(?!.*\.test\.tsx?$)/, BUILDS_THE_SITE, /^public\//, /^functions\//, /^index\.html$/, /^wrangler\.json$/, /^(vite|tailwind|postcss)\.config\.ts$/, /^package\.json$/, /^pnpm-lock\.yaml$/],
    quiet: [COMPARED_SRC, BUILDS_THE_SITE, /^package\.json$/, /^pnpm-lock\.yaml$/],
  },
  'CasHil/home': {
    door: (file, { doors }) => !doors || (among(doors.doors, file) && !among(doors.except, file)),
    outward: [/^tooling\/projects\/(?!xir-lineage\/)(?!.*\/(AGENTS|README|DESIGN)\.md$)/],
    quiet: [],
  },
};

export const MAX_FILES = 100;

export interface Doors {
  doors: string[];
  except: string[];
}

export interface Change {
  repo: string;
  files: string[] | null;
  unseen: boolean;
  tightened?: boolean;
  bumped?: boolean;
  weakensTest?: boolean;
  doors?: Doors | null;
  addsTests?: boolean;
}

export type Counts = Record<string, number>;

export function onlyLowered(before: Counts, after: Counts): boolean {
  return Object.entries(after).every(([key, count]) => count <= (before[key] ?? 0));
}

const matches = (patterns: RegExp[], file: string): boolean => patterns.some((re) => re.test(file));

const countable = (files: string[]): boolean => files.length > 0 && files.length < MAX_FILES;

export function audience(change: Change): Audience {
  const { repo, files, unseen } = change;
  const rules = REPOS[repo];
  if (!files || !countable(files) || change.weakensTest) return 'casper';
  if (!rules) return change.addsTests ? 'auto' : 'casper';
  if (files.some((file) => rules.door(file, change))) return 'casper';
  const outward = files.filter((file) => matches(rules.outward, file));
  if (outward.length === 0) return 'auto';
  return unseen && outward.every((file) => matches(rules.quiet, file)) ? 'auto' : 'casper';
}
