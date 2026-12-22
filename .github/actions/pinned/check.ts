import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const OWN = /^CasHil\//i;
const EXACT = /^v?\d+\.\d+(\.\d+)?([-+.][\w.+-]+)?$/;
const VENDORED = /(^|\/)(node_modules|skills)\//;
const WORKFLOW = /(^|\/)(\.github\/.*\.ya?ml|action\.ya?ml)$/;
const SHELL = /(\.(sh|zsh|bash)|(^|\/)(Dockerfile[^/]*|package\.json))$/;
const START = String.raw`(?:^|[;&|(]|\brun:|\bsudo|\bthen|\bdo|\belse|\bif|!|": ")\s*(?:[A-Z_]+=\S+\s+)*`;
const ON_PURPOSE = /#\s*latest on purpose: \S/;
const LOCKS = ['pnpm-lock.yaml', 'package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'bun.lock'];
const VALUE_FLAGS = new Set(['--prefix', '--python', '--from', '--cache', '--target', '--features', '-C']);

type Known = ReadonlySet<string>;

interface Rule {
  name: string;
  pattern: RegExp;
  problem: (match: RegExpMatchArray, known: Known) => string | null;
}

function unquoted(rest: string): string {
  return rest.replace(/"[^" ]*\$\(.*\)"/g, '$SHELL').replace(/"([^"$]*)"/g, '$1');
}

function words(rest: string): string[] {
  const plain = unquoted(rest);
  const all = (plain.split(/\s*(?:&&|\|\||[;|>#)]|\\$)/)[0] ?? '').trim().split(/\s+/).filter(Boolean);
  return all.filter((word, i) => !word.startsWith('-') && !VALUE_FLAGS.has(all[i - 1] ?? ''));
}

function isLocal(word: string): boolean {
  return /^[./~]/.test(word) || word.includes('$') || /github\.com\/CasHil\//i.test(word);
}

function versioned(word: string, separator: string): boolean {
  const at = word.indexOf(separator, 1);
  return at > 0 && EXACT.test(word.slice(at + separator.length));
}

function firstLoose(rest: string, separator: string, known: Known): string | null {
  return words(rest).find((word) => !isLocal(word) && !versioned(word, separator) && !known.has(word)) ?? null;
}

function looseRunner(rest: string, known: Known): string | null {
  if (/^\s*--no(-install)?\b/.test(rest)) return null;
  const packages = [...unquoted(rest).matchAll(/(?:^|\s)(?:-p|--package)[= ](\S+)/g)].map((m) => m[1] ?? '');
  const named = packages.length ? packages : words(rest).slice(0, 1);
  return named.find((word) => !isLocal(word) && !versioned(word, '@') && !versioned(word, '==') && !known.has(word)) ?? null;
}

const command = (names: string): RegExp => new RegExp(`${START}(?:${names})(\\s.*)?$`);
const say = (loose: string | null, fix: string): string | null => (loose ? `${loose} has no fixed version. ${fix}` : null);

const RULES: Rule[] = [
  {
    name: 'npx',
    pattern: command('npx|pnpx|bunx|uvx|pipx run|pnpm dlx|npm exec|yarn dlx'),
    problem: (m, known) => say(looseRunner(m[1] ?? '', known), 'Write name@1.2.3, or npx --no-install for a package this repo installs.'),
  },
  {
    name: 'npm install',
    pattern: command('npm (?:i|install|add)|pnpm add|yarn add|bun add'),
    problem: (m) => {
      const rest = m[1] ?? '';
      if (words(rest).length === 0) return 'This installs whatever is newest in range. Use npm ci with a committed lockfile.';
      return say(firstLoose(rest, '@', new Set()), 'Write name@1.2.3.');
    },
  },
  {
    name: 'pip install',
    pattern: command('(?:python3? -m )?pip3? install|pipx install|uv tool install|uv pip install'),
    problem: (m) => (/(^|\s)(-r|--requirement)\b/.test(m[1] ?? '') ? null : say(firstLoose(m[1] ?? '', '==', new Set()), 'Write name==1.2.3.')),
  },
  {
    name: 'cargo install',
    pattern: command('cargo (?:install|binstall)'),
    problem: (m) => (/--(version|path|rev|tag)\b/.test(m[1] ?? '') ? null : say(firstLoose(m[1] ?? '', '@', new Set()), 'Write name@1.2.3.')),
  },
  {
    name: 'piped installer',
    pattern: /curl .*\|\s*(?:sudo\s+)?(?:ba|z)?sh\b(.*)$/,
    problem: (m) => (/\s-s\s+(--\s+)?(stable|v?\d+\.\d+)/.test(m[1] ?? '') ? null : 'This runs whatever the site serves today. Name a version or the stable channel: | bash -s 1.2.3.'),
  },
  {
    name: 'moving download',
    pattern: /(?:raw\.githubusercontent\.com\/([\w.-]+\/[\w.-]+)\/(?:HEAD|main|master)\/|github\.com\/([\w.-]+\/[\w.-]+)\/releases\/latest\/)/,
    problem: (m) => (OWN.test(m[1] ?? m[2] ?? '') ? null : 'This link moves with every upstream change. Use a commit SHA or a version in it.'),
  },
  {
    name: '@latest',
    pattern: /[\w/-]+@(latest|next|canary)\b/,
    problem: (m) => `${m[0]} moves with every release. Write the version.`,
  },
];

export function usesProblem(line: string): string | null {
  const [, target, note = ''] = /^\s*(?:-\s+)?uses:\s*['"]?([^\s'"#]+)['"]?\s*(#.*)?$/.exec(line) ?? [];
  return target === undefined ? null : actionProblem(target, note);
}

function actionProblem(target: string, note: string): string | null {
  if (target.startsWith('./') || OWN.test(target)) return null;
  if (target.startsWith('docker://')) return target.includes('@sha256:') ? null : `${target} is a tag that can move. Pin it to @sha256:….`;
  if (!/@[0-9a-f]{40}$/.test(target)) return `${target} can be moved to other code. Pin it to the release's commit: owner/action@<40-character SHA> # v1.2.3.`;
  return /^#\s*\S/.test(note) ? null : `${target} doesn't say which release it is. Add it as a comment (# v1.2.3), so updates can find it.`;
}

export function commandProblem(line: string, known: Known): string | null {
  if (/^\s*(#|\/\/)/.test(line)) return null;
  const code = line.replace(/\b(echo|printf|info|warn)\s+("[^"]*"|'[^']*')/g, '$1');
  for (const rule of RULES) {
    const match = code.match(rule.pattern);
    const problem = match && rule.problem(match, known);
    if (problem) return `${rule.name}: ${problem}`;
  }
  return null;
}

export function imageProblem(line: string, stages: Known): string | null {
  const image = /^\s*FROM\s+(?:--\S+\s+)*(\S+)/i.exec(line)?.[1];
  if (!image || image === 'scratch' || image.includes('$') || stages.has(image)) return null;
  return /@sha256:|:v?\d[^/]*$/.test(image) ? null : `${image} has no version. Write image:1.2.3.`;
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? { ...value } : {};
}

function dependencies(json: Record<string, unknown>): [string, unknown][] {
  return ['dependencies', 'devDependencies', 'optionalDependencies'].flatMap((key) => Object.entries(record(json[key])));
}

export function rangeProblems(text: string, locked: boolean): string[] {
  if (locked) return [];
  const loose = dependencies(record(JSON.parse(text))).filter(([, version]) => !/^(workspace:|file:|link:)/.test(String(version)) && !EXACT.test(String(version)));
  return loose.map(([name, version]) => `${name} is ${String(version)} and there is no lockfile. Commit a lockfile or write the exact version.`);
}

export function mcpProblems(text: string): string[] {
  return Object.entries(record(record(JSON.parse(text))['mcpServers'])).flatMap(([name, server]) => {
    const { command: program, args } = record(server);
    const line = [program, args].flat().map(String).join(' ');
    const problem = commandProblem(line, new Set());
    return problem ? [`tool server ${name}: ${problem}`] : [];
  });
}

function lineProblems(file: string, text: string, known: Known): string[] {
  const stages = new Set([...text.matchAll(/^\s*FROM\s.*\sAS\s+(\S+)/gim)].map((m) => m[1] ?? ''));
  const docker = basename(file).startsWith('Dockerfile');
  const lines = text.split('\n');
  return lines.flatMap((line, i) => {
    if (ON_PURPOSE.test(line) || ON_PURPOSE.test(lines[i - 1] ?? '')) return [];
    const problem = (WORKFLOW.test(file) ? usesProblem(line) : null) ?? (docker ? imageProblem(line, stages) : null) ?? commandProblem(line, known);
    return problem ? [`${file}:${String(i + 1)}: ${problem}`] : [];
  });
}

function hookProblems(file: string, text: string): string[] {
  const revs = text.split('\n').map((line, i) => ({ rev: /^\s*rev:\s*(\S+)/.exec(line)?.[1], line: i + 1 }));
  return revs.filter(({ rev }) => rev && !/^[0-9a-f]{40}$/.test(rev)).map(({ rev, line }) => `${file}:${String(line)}: ${rev ?? ''} is a tag that can move. Run: pre-commit autoupdate --freeze.`);
}

function hasLock(root: string, file: string): boolean {
  const folder = dirname(file);
  if (LOCKS.some((lock) => existsSync(join(root, folder, lock)))) return true;
  return folder !== '.' && hasLock(root, folder);
}

export function problemsIn(root: string, files: string[]): string[] {
  const own = files.filter((file) => !VENDORED.test(file) && existsSync(join(root, file)));
  const read = (file: string): string => readFileSync(join(root, file), 'utf8');
  const manifests = own.filter((file) => basename(file) === 'package.json');
  const known = new Set(manifests.filter((file) => hasLock(root, file)).flatMap((file) => dependencies(record(JSON.parse(read(file)))).map(([name]) => name)));
  return own.flatMap((file) => [
    ...(WORKFLOW.test(file) || SHELL.test(file) ? lineProblems(file, read(file), known) : []),
    ...(basename(file) === 'package.json' ? rangeProblems(read(file), hasLock(root, file)).map((p) => `${file}: ${p}`) : []),
    ...(basename(file) === '.mcp.json' ? mcpProblems(read(file)).map((p) => `${file}: ${p}`) : []),
    ...(basename(file) === '.pre-commit-config.yaml' ? hookProblems(file, read(file)) : []),
  ]);
}

if (import.meta.main) {
  const root = process.argv[2] ?? '.';
  const files = execFileSync('git', ['-C', root, 'ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const problems = problemsIn(root, files);
  if (problems.length) {
    console.error(`${String(problems.length)} loose version(s). Everything a job or an agent installs has a fixed version:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    process.exit(1);
  }
  console.log('Everything the workflows and scripts install has a fixed version.');
}
