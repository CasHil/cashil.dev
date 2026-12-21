export const BASELINE = 'lint/baseline.json';

const ONE_WAY_DOORS: RegExp[] = [
  /^\.github\//,
  /^\.claude\/settings\.json$/,
  /^\.vale\.ini$/,
  /^styles\//,
  /^scripts\/(lint-copy|lint-prose|merge-gate|doors|proof-page|screenshot)\./,
  /^proof\//,
  /^src\/(design-language|unslop-design-rules)\.test\.tsx$/,
  /^\.(oxlintrc\.json|jscpd\.json|dependency-cruiser\.ts)$/,
  /^lint\/guardrails\.ts$/,
  /^scripts\/(lint-ratchet|findings|mutate-changed|crap|knip)\./,
  /^knip\.json$/,
  /^budgets\.json$/,
  /^scripts\/(page-check|dependency-check|pr-size)\./,
  /^stryker\.config\.json$/,
  /^REVIEW\.md$/,
  /^review\/lib\/audience\.ts$/,
  /^(.+\/)?tsconfig(\.strict|\.node)?\.json$/,
];

const ANY_REPO_DOORS: RegExp[] = [/^\.github\//, /baseline/, /merge[-_]gate/, /(^|\/)(lint|hooks?)\//, /^\.pre-commit/];

export function isDoor(file: string): boolean {
  return file === BASELINE || ONE_WAY_DOORS.some((re) => re.test(file));
}

function isAnyRepoDoor(file: string): boolean {
  return isDoor(file) || ANY_REPO_DOORS.some((re) => re.test(file));
}

if (import.meta.main) {
  const [flag, ...rest] = process.argv.slice(2);
  const doors = flag === '--any-repo' ? rest.filter(isAnyRepoDoor) : process.argv.slice(2).filter(isDoor);
  if (doors.length) console.log(doors.join('\n'));
}
