import { BASELINE, MANIFEST } from '../../scripts/doors.ts';
import type { Owned } from './owners.ts';
import { REPOS, type Repo } from './repos.ts';

export const AUDIENCES = ['casper', 'evening', 'auto'] as const;
export type Audience = (typeof AUDIENCES)[number];

export const MAX_FILES = 100;

export interface Change {
  repo: string;
  files: string[] | null;
  shown: boolean | null;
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

function needsOwner(files: string[], harmless: RegExp[], { owned, tightened, bumped, weakensTest }: Change): boolean {
  if (!owned || weakensTest) return true;
  return files.some((file) => owned(file) && !matches(harmless, file) && !(tightened && file === BASELINE) && !(bumped && file === MANIFEST));
}

const notOnlineYet = (file: string, { onlineLater = [] }: Repo): boolean => matches(onlineLater, file);

const checksComeFirst = (change: Change, files: string[], rules: Repo): boolean =>
  rules.onlineLater !== undefined && change.owned !== null && needsOwner(files, rules.harmless, change);

function announcesUnseen(files: string[], visible: string[], { announced }: Change, rules: Repo): boolean {
  return announced === true && !rules.filmed(files) && !visible.some((file) => notOnlineYet(file, rules));
}

function mergesUnseen(change: Change, files: string[], visible: string[], rules: Repo): boolean {
  const nobodySees = (file: string): boolean => notOnlineYet(file, rules) || (change.unseen && matches(rules.compared, file));
  return files.length < MAX_FILES && visible.every(nobodySees) && !announcesUnseen(files, visible, change, rules) && !needsOwner(files, rules.harmless, change);
}

function decided(change: Change, files: string[], rules: Repo): Audience {
  const visible = files.filter((file) => !matches(rules.internal, file));
  if (checksComeFirst(change, files, rules)) return 'evening';
  if (change.shown ?? visible.length > 0) return 'casper';
  return mergesUnseen(change, files, visible, rules) ? 'auto' : 'evening';
}

export function changesChecks(change: Change): boolean {
  const rules = REPOS[change.repo];
  return !rules || !change.files || change.files.length >= MAX_FILES || needsOwner(change.files, rules.harmless, change);
}

export function touchesProtected({ files, owned }: Change): boolean {
  return !files || !owned || files.some(owned);
}

export function audience(change: Change): Audience {
  const { repo, files } = change;
  const rules = REPOS[repo];
  return rules && files && files.length > 0 ? decided(change, files, rules) : 'casper';
}
