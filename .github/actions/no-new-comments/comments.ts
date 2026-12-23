export interface Comment {
  raw: string;
  lines: string[];
  line: number;
  start: number;
  end: number;
  next: string;
}

type Span = [start: number, end: number];

const BLOCK = String.raw`\/\*[\s\S]*?(?:\*\/|$)`;
const STRING = String.raw`"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?`;
const SCRIPT_STRING = STRING.replace("|'", String.raw`|(?<!\w)'`);
const LONG_STRING = String.raw`"""(?:\\[\s\S]|[^\\])*?"""|'''(?:\\[\s\S]|[^\\])*?'''`;
const BEFORE_REGEX = String.raw`(?:^|[(,=:[!&|?{};+*%>~^-]|\b(?:return|typeof|case|in|of|delete|void|throw|new|else|do|await|yield))\s*`;
const REGEX = String.raw`\/(?<=${BEFORE_REGEX}\/)(?![*/>])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/`;
const RUST_STRING = String.raw`\bb?r(?<hashes>#*)"[\s\S]*?"\k<hashes>|"(?:\\[\s\S]|[^"\\])*"|'(?:\\.[^'\n]*|[^\\'\n])'`;
const HEREDOC = String.raw`<<-?\s*(?<quote>["']?)(?<word>[A-Za-z_]\w*)\k<quote>[\s\S]*?\n\s*\k<word>(?=\n|$)`;

const pattern = (comment: string, ...skipped: string[]): RegExp => new RegExp(`(?<comment>${comment})|${skipped.join('|')}`, 'g');

const SCRIPT = pattern(String.raw`${BLOCK}|(?<!:)\/\/.*`, SCRIPT_STRING, REGEX, '(?<bracket>[`{}])');
const STYLE = pattern(BLOCK, STRING);
const MARKUP = /(?<comment><!--[\s\S]*?(?:-->|$))/g;
const JVM = pattern(String.raw`${BLOCK}|\/\/.*`, LONG_STRING, STRING);

const LANGUAGES: Record<string, RegExp> = {
  ...Object.fromEntries(['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs'].map((kind) => [kind, SCRIPT])),
  css: STYLE,
  java: JVM,
  kt: JVM,
  py: pattern('#.*', LONG_STRING, STRING),
  rs: pattern(String.raw`${BLOCK}|\/\/.*`, RUST_STRING),
  sh: pattern(String.raw`(?<![^\s;(])#.*`, HEREDOC, String.raw`\\[\s\S]|"(?:\\[\s\S]|[^"\\])*"|'[^']*'`),
  sql: pattern(String.raw`${BLOCK}|--.*`, `'[^']*'|"[^"]*"`),
};

const COMPONENT = /\.(vue|svelte)$/i;
const COMPONENT_PART = /(?<=<(script|style)\b[^>]*>)[\s\S]*?(?=<\/\1>)/g;
const TEMPLATE_TEXT = /(?:\\[\s\S]|\$(?!\{)|[^\\`$])*(?:`|\$\{|$)/y;

const extension = (path: string): string => path.split('.').at(-1)?.toLowerCase() ?? '';

export function isCode(path: string): boolean {
  return extension(path) in LANGUAGES || COMPONENT.test(path);
}

class Templates {
  private readonly outer: number[] = [];
  private braces = 0;
  private readonly source: string;

  constructor(source: string) {
    this.source = source;
  }

  after(bracket: string, end: number): number {
    if (bracket === '`') return this.skipText(end);
    if (bracket === '{') this.braces += 1;
    else if (this.outer.at(-1) === this.braces) {
      this.outer.pop();
      return this.skipText(end);
    } else this.braces -= 1;
    return end;
  }

  private skipText(from: number): number {
    TEMPLATE_TEXT.lastIndex = from;
    const text = TEMPLATE_TEXT.exec(this.source)?.[0] ?? '';
    if (text.endsWith('${')) this.outer.push(this.braces);
    return from + text.length;
  }
}

function spansOf(source: string, language: RegExp): Span[] {
  const spans: Span[] = [];
  const templates = new Templates(source);
  const scanner = new RegExp(language);
  for (let match = scanner.exec(source); match; match = scanner.exec(source)) {
    const end = match.index + match[0].length;
    if (match.groups?.['comment']) spans.push([match.index, end]);
    const bracket = match.groups?.['bracket'];
    if (bracket) scanner.lastIndex = templates.after(bracket, end);
  }
  return spans;
}

function componentSpans(source: string): Span[] {
  const parts = [...source.matchAll(COMPONENT_PART)];
  const inside = parts.flatMap((part) =>
    spansOf(part[0], part[1] === 'script' ? SCRIPT : STYLE).map(([start, end]): Span => [start + part.index, end + part.index]),
  );
  const markup = source.replace(COMPONENT_PART, (part) => ' '.repeat(part.length));
  return [...inside, ...spansOf(markup, MARKUP)].toSorted(([a], [b]) => a - b);
}

function isAlone(source: string, [start]: Span): boolean {
  return source.slice(source.lastIndexOf('\n', start - 1) + 1, start).trim() === '';
}

function continues(source: string, last: Span, span: Span): boolean {
  const between = source.slice(last[1], span[0]);
  const block = /^(?:\/\*|<!--)/;
  return /^\n[^\S\n]*$/.test(between) && isAlone(source, last) && !block.test(source.slice(...last)) && !block.test(source.slice(...span));
}

function joined(source: string, spans: Span[]): Span[] {
  const result: Span[] = [];
  for (const span of spans) {
    const last = result.at(-1);
    if (last && continues(source, last, span)) last[1] = span[1];
    else result.push(span);
  }
  return result;
}

const MARKERS = /^(?:\/\*+!?|\/\/[/!]?|#+|--|<!--|\*(?!\/))?\s*|\s*(?:\*+\/|-->)$/g;

function linesOf(raw: string): string[] {
  return raw
    .split('\n')
    .map((line) => line.trim().replace(MARKERS, '').trim())
    .filter(Boolean);
}

export function commentsIn(path: string, source: string): Comment[] {
  const language = LANGUAGES[extension(path)];
  const spans = language ? spansOf(source, language) : componentSpans(source);
  return joined(source, spans)
    .map(([start, end]) => {
      const raw = source.slice(start, end);
      return { raw, lines: linesOf(raw), line: source.slice(0, start).split('\n').length, start, end, next: source.slice(end).trimStart() };
    })
    .filter(({ lines }) => lines.length > 0);
}

const LINK = /https?:\/\/[^\s/]+\.[^\s/]+/;
const LICENCE = /\b(?:copyright|SPDX-License-Identifier|licen[cs]ed under)\b/i;
const INSTRUCTION =
  /^(?:prettier-ignore|@vitest-environment|@jsx|@vite-ignore|[@#]__PURE__|<reference |Stryker (?:disable|restore)\b[^:]*: ?\S|shellcheck (?:shell|source)=|-\*- coding|SAFETY: \S|latest on purpose: \S|\/\/\/ script)/;
const PUBLIC_ITEM = /^(?:#\[[^\]]*\]\s*)*pub\b(?!\()/;

function isPublicRustDoc(path: string, { raw, next }: Comment): boolean {
  if (raw.startsWith('//!')) return /(^|\/)lib\.rs$/.test(path);
  return raw.startsWith('///') && path.endsWith('.rs') && PUBLIC_ITEM.test(next);
}

export function mayStay(path: string, comment: Comment): boolean {
  const text = comment.lines.join('\n');
  const isShebang = comment.start === 0 && comment.raw.startsWith('#!');
  const isLicence = comment.line <= 3 && LICENCE.test(text);
  return isShebang || isLicence || LINK.test(text) || INSTRUCTION.test(text) || isPublicRustDoc(path, comment);
}
