import { isDoor } from '../../scripts/doors.ts';

export type Audience = 'casper' | 'auto';

interface Repo {
  door: (file: string) => boolean;
  outward: RegExp[];
  quiet: RegExp[];
}

const HOME_DOORS = [/^\.github\//, /^\.claude\//, /^\.pre-commit-config\.yaml$/, /^\.gitleaks\.toml$/, /^AGENTS\.md$/, /^CLAUDE\.md$/, /^tooling\/scripts\//];

const REPOS: Record<string, Repo> = {
  'CasHil/cashil.dev': {
    door: isDoor,
    outward: [/^src\/(?!setupTests\.ts$)(?!.*\.test\.tsx?$)/, /^public\//, /^functions\//, /^index\.html$/, /^wrangler\.json$/, /^(vite|tailwind|postcss)\.config\.ts$/, /^package\.json$/, /^pnpm-lock\.yaml$/],
    quiet: [/^src\//, /^package\.json$/, /^pnpm-lock\.yaml$/],
  },
  'CasHil/home': {
    door: (file) => HOME_DOORS.some((re) => re.test(file)),
    outward: [/^tooling\/projects\/(?!xir-lineage\/)(?!.*\/(AGENTS|README|DESIGN)\.md$)/],
    quiet: [],
  },
};

export const MAX_FILES = 100;

export interface Change {
  repo: string;
  files: string[] | null;
  unseen: boolean;
}

const matches = (patterns: RegExp[], file: string): boolean => patterns.some((re) => re.test(file));

export function audience({ repo, files, unseen }: Change): Audience {
  const rules = REPOS[repo];
  if (!rules || !files || files.length === 0 || files.length >= MAX_FILES) return 'casper';
  if (files.some(rules.door)) return 'casper';
  const outward = files.filter((file) => matches(rules.outward, file));
  if (outward.length === 0) return 'auto';
  return unseen && outward.every((file) => matches(rules.quiet, file)) ? 'auto' : 'casper';
}
