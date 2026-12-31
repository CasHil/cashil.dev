export const BASELINE = 'lint/baseline.json';

export const MANIFEST = 'package.json';

const ONE_WAY_DOORS: RegExp[] = [
  /^\.github\//,
  /^\.claude\/settings\.json$/,
  /^\.vale\.ini$/,
  /^styles\//,
  /^scripts\/(lint-copy|lint-prose|vale-alerts|merge-gate|doors|screenshot)\./,
  /^doubletake\//,
  /^src\/(design-language|unslop-design-rules)\.test\.tsx$/,
  /^\.(oxlintrc\.json|jscpd\.json|dependency-cruiser\.ts)$/,
  /^lint\/guardrails\.ts$/,
  /^scripts\/(lint-ratchet|findings|mutate-changed|crap|knip)\./,
  /^knip\.json$/,
  /^budgets\.json$/,
  /^scripts\/(check|page-check|dependency-check|pr-size)\./,
  /^stryker\.config\.json$/,
  /^REVIEW\.md$/,
  /^pulls\/lib\/audience\.ts$/,
  /^(.+\/)?tsconfig(\.strict|\.node)?\.json$/,
];

const SITE_DOORS: RegExp[] = [
  /(^|\/)\./,
  /^(?!(index\.html|wrangler\.json|(tailwind|postcss)\.config\.ts|pnpm-lock\.yaml|[^/]+\.md)$)[^/]+$/,
  /^pulls\/((run|judge|wait)\.ts$|judge\.md$|lib\/)/,
  /^agents\/(?!README\.md$|tests\.ts$)/,
  /^upkeep\/(run\.ts$|lib\/)/,
  /^scripts\/(changed-pages|check_attribution|check-runs|no_new_js|sync-secrets)\.(?!test\.)/,
  /^src\/setupTests\.ts$/,
];

const ANY_REPO_DOORS: RegExp[] = [/^\.github\//, /baseline/, /merge[-_]gate/, /(^|\/)(lint|hooks?)\//, /^\.pre-commit/];

export function isDoor(file: string): boolean {
  return isSharedDoor(file) || SITE_DOORS.some((re) => re.test(file));
}

function isSharedDoor(file: string): boolean {
  return file === BASELINE || ONE_WAY_DOORS.some((re) => re.test(file));
}

function isAnyRepoDoor(file: string): boolean {
  return isSharedDoor(file) || ANY_REPO_DOORS.some((re) => re.test(file));
}

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

function withoutVersions(manifest: unknown): string | null {
  if (!isFields(manifest)) return null;
  const { dependencies = {}, devDependencies = {}, ...rest } = manifest;
  if (!isFields(dependencies) || !isFields(devDependencies)) return null;
  return JSON.stringify([rest, Object.keys(dependencies), Object.keys(devDependencies)]);
}

function versionsIn(manifest: unknown): string[] {
  if (!isFields(manifest)) return [];
  return [manifest['dependencies'], manifest['devDependencies']].flatMap((group) => (isFields(group) ? Object.values(group).map(String) : []));
}

const PLAIN_VERSION = /^[\^~]?\d+\.\d+\.\d+$/;

const notOlder = (before = '', after = ''): boolean =>
  before === after || (PLAIN_VERSION.test(before) && PLAIN_VERSION.test(after) && after.replace(/^[\^~]/, '').localeCompare(before.replace(/^[\^~]/, ''), 'en', { numeric: true }) >= 0);

export function onlyVersionsMoved(before: unknown, after: unknown): boolean {
  const kept = withoutVersions(before);
  const [old, now] = [versionsIn(before), versionsIn(after)];
  return kept !== null && kept === withoutVersions(after) && now.every((version, i) => notOlder(old[i], version));
}

const TEST = /(\.test\.[cm]?[jt]sx?|(^|\/)(tests\.ts|tests\/.+\.rs|test_\w+\.py))$/;

export interface ChangedFile {
  filename: string;
  status?: string | undefined;
  previous_filename?: string | undefined;
  additions?: number | undefined;
  deletions?: number | undefined;
}

export function weakenedTests(files: ChangedFile[]): string[] {
  const weakened = files.filter(({ filename, status, previous_filename: before = filename, additions = 0, deletions = 0 }) =>
    TEST.test(before) && (status === 'removed' || !TEST.test(filename) || deletions > additions));
  return weakened.map(({ filename, previous_filename: before = filename }) => before);
}

if (import.meta.main) {
  const [flag, ...rest] = process.argv.slice(2);
  const doors = flag === '--any-repo' ? rest.filter(isAnyRepoDoor) : process.argv.slice(2).filter(isDoor);
  if (doors.length) console.log(doors.join('\n'));
}
