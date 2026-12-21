import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { z } from 'zod';
import { bodyProblems, SITE_REPO } from './pr-body.ts';

export interface PrWrite {
  repo: string;
  body: string | null;
  unreadable: boolean;
}

const TOKEN = /'([^']*)'|"((?:\\.|[^"\\])*)"|\\([\s\S])|([;&|\n])|([ \t]+)|([^\s'"\\;&|]+)/g;

const tokenText = ([, single, double, escaped, , , bare]: RegExpMatchArray): string =>
  single ?? double?.replace(/\\(["\\$`])/g, '$1') ?? (escaped === '\n' ? '' : escaped) ?? bare ?? '';

export function shellWords(command: string): string[] {
  const words: string[] = [];
  let word: string | null = null;
  for (const token of command.matchAll(TOKEN)) {
    const [, , , , separator, space] = token;
    if (space === undefined && separator === undefined) {
      word = (word ?? '') + tokenText(token);
      continue;
    }
    if (word !== null) words.push(word);
    if (separator !== undefined) words.push(';');
    word = null;
  }
  return word === null ? words : [...words, word];
}

const HEREDOC = /<<-?\s*(['"]?)([A-Za-z_]\w*)\1([^\n]*)\n([\s\S]*?)\n\s*\2\s*(?:\n|$)/;

const heredoc = (command: string): string | null => HEREDOC.exec(command)?.[4] ?? null;

const PULLS = /^\/?repos\/([^/]+\/[^/]+)\/pulls(?:\/\d+)?$/;
const jsonBody = z.object({ body: z.string() });
const DYNAMIC = /\$\(|`/;

function readFile(path: string, cwd: string): string | null {
  try {
    return readFileSync(isAbsolute(path) ? path : resolve(cwd, path), 'utf8');
  } catch {
    return null;
  }
}

function fromJson(source: string | null): string | null {
  try {
    return jsonBody.parse(JSON.parse(source ?? '')).body;
  } catch {
    return null;
  }
}

const got = (body: string | null): Omit<PrWrite, 'repo'> => ({ body, unreadable: body === null });
const literal = (value: string): Omit<PrWrite, 'repo'> => (DYNAMIC.test(value) ? got(null) : got(value));

interface Source {
  cwd: string;
  stdin: string | null;
}

const fileOrStdin = (path: string, from: Source): string | null => (path === '-' ? from.stdin : readFile(path, from.cwd));

const FIELD_FLAG = /^(?:-f|-F|--field|--raw-field)$/;
const INLINE_FIELD = /^(-f|-F|--field=|--raw-field=)(body=[\s\S]*)$/;

function apiField(flag: string, value: string): { raw: string; file: boolean } | null {
  const inline = INLINE_FIELD.exec(flag);
  const name = inline?.[1] ?? flag;
  const field = inline?.[2] ?? (FIELD_FLAG.test(flag) ? value : '');
  if (!field.startsWith('body=')) return null;
  const raw = field.slice('body='.length);
  return { raw, file: /^(?:-F|--field)/.test(name) && raw.startsWith('@') };
}

function apiBody(call: string[], from: Source): Omit<PrWrite, 'repo'> | null {
  for (const [at, flag] of call.entries()) {
    const value = call[at + 1] ?? '';
    if (flag === '--input') return got(fromJson(fileOrStdin(value, from)));
    const field = apiField(flag, value);
    if (field) return field.file ? got(fileOrStdin(field.raw.slice(1), from)) : literal(field.raw);
  }
  return null;
}

function prBody(call: string[], from: Source): Omit<PrWrite, 'repo'> | null {
  for (const [at, flag] of call.entries()) {
    const value = call[at + 1] ?? '';
    if (flag === '-b' || flag === '--body') return literal(value);
    if (flag === '-F' || flag === '--body-file') return got(fileOrStdin(value, from));
  }
  return null;
}

function apiWrite(call: string[], from: Source): PrWrite | null {
  const path = call.map((w) => w.split('?')[0] ?? '').find((w) => PULLS.test(w));
  if (path === undefined) return null;
  const found = apiBody(call, from);
  return found && { repo: PULLS.exec(path)?.[1] ?? SITE_REPO, ...found };
}

function cliWrite(call: string[], from: Source): PrWrite | null {
  const found = prBody(call, from);
  const repoAt = call.findIndex((w) => w === '-R' || w === '--repo');
  return found && { repo: repoAt === -1 ? SITE_REPO : (call[repoAt + 1] ?? SITE_REPO), ...found };
}

function ghWrite(call: string[], from: Source): PrWrite | null {
  if (call[0] === 'api') return apiWrite(call, from);
  return call[0] === 'pr' && (call[1] === 'create' || call[1] === 'edit') ? cliWrite(call, from) : null;
}

export function prWrites(command: string, cwd: string): PrWrite[] {
  const words = shellWords(command.replace(HEREDOC, ' $3\n'));
  const from = { cwd, stdin: heredoc(command) };
  return words.flatMap((word, at) => {
    if (word !== 'gh') return [];
    const end = words.indexOf(';', at);
    return [ghWrite(words.slice(at + 1, end === -1 ? undefined : end), from)].filter((w) => w !== null);
  });
}

const hookInput = z.object({
  tool_name: z.string(),
  tool_input: z.object({ command: z.string(), body: z.string(), owner: z.string(), repo: z.string() }).partial(),
  cwd: z.string().optional(),
});
type HookInput = z.infer<typeof hookInput>;

const UNREADABLE = 'write the description to a file and pass it as `-F body=@file.md` (or `--input file.json`), so this check can read it before GitHub does';
const GITHUB_PR_TOOL = /github.*(?:create_pull_request|update_pull_request)/;

function writesOf(input: HookInput, cwd: string): PrWrite[] {
  const args = input.tool_input;
  if (input.tool_name === 'Bash') return prWrites(args.command ?? '', input.cwd ?? cwd);
  if (!GITHUB_PR_TOOL.test(input.tool_name) || args.body === undefined) return [];
  return [{ repo: `${args.owner ?? 'CasHil'}/${args.repo ?? 'cashil.dev'}`, body: args.body, unreadable: false }];
}

export function hookVerdict(input: HookInput, cwd: string): string | null {
  const lines = writesOf(input, cwd).flatMap((write) =>
    (write.unreadable ? [UNREADABLE] : bodyProblems(write.body ?? '', write.repo)).map((problem) => `PR description for ${write.repo}: ${problem}`),
  );
  return lines.length ? `${lines.join('\n')}\nFix the description, then send it again (template: .github/pull_request_template.md).` : null;
}

function hook(): void {
  const verdict = hookVerdict(hookInput.parse(JSON.parse(readFileSync(0, 'utf8'))), process.cwd());
  if (verdict) {
    console.error(verdict);
    process.exit(2);
  }
}

if (import.meta.main) {
  hook();
}
