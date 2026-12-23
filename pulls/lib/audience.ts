import { BASELINE, MANIFEST } from '../../scripts/doors.ts';
import type { Owned } from './owners.ts';
import { REPOS, type Repo } from './repos.ts';

export const AUDIENCES = ['casper', 'evening', 'auto'] as const;
export type Audience = (typeof AUDIENCES)[number];

export const MAX_FILES = 100;

export interface Change {
  repo: string;
  files: string[] | null;
  unseen: boolean;
  owned: Owned | null;
  tightened?: boolean;
  bumped?: boolean;
  weakensTest?: boolean;
  announced?: boolean;
}

export type Counts = Record<string, number>;

export function onlyLowered(before: Counts, after: Counts): boolean {
  return Object.entries(after).every(([key, count]) => count <= (before[key] ?? 0));
}

const matches = (patterns: RegExp[], file: string): boolean => patterns.some((re) => re.test(file));

const countable = (files: string[]): boolean => files.length > 0 && files.length < MAX_FILES;

function needsOwner(files: string[], harmless: RegExp[], { owned, tightened, bumped, weakensTest }: Change): boolean {
  if (!owned || weakensTest) return true;
  return files.some((file) => owned(file) && !matches(harmless, file) && !(tightened && file === BASELINE) && !(bumped && file === MANIFEST));
}

function decided(change: Change, files: string[], rules: Repo): Audience {
  const { unseen, announced } = change;
  const visible = files.filter((file) => !matches(rules.internal, file));
  const filmed = rules.filmed(files);
  const shown = filmed ? !unseen : files.some((file) => matches(rules.text, file));
  if (shown && visible.length > 0) return 'casper';
  if (!visible.every((file) => unseen && matches(rules.compared, file))) return 'evening';
  return (announced && !filmed) || needsOwner(files, rules.harmless, change) ? 'evening' : 'auto';
}

export function audience(change: Change): Audience {
  const { repo, files } = change;
  const rules = REPOS[repo];
  return rules && files && countable(files) ? decided(change, files, rules) : 'casper';
}
