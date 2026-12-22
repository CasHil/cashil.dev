import fs from 'node:fs';

const SOFT_LIMIT = 3;
export const ALLOW_MORE = '<!-- proof: allow-more -->';
const PAGE_OPTIONS = ['phone', 'dark', 'nl', 'en', 'kept'] as const;
type PageOption = (typeof PAGE_OPTIONS)[number];
const isPageOption = (option: string): option is PageOption => PAGE_OPTIONS.some((known) => known === option);
const GIVEN = /^(?:Page:|Given(?:\s+page)?)\s*(\S+)(?:\s*\(([^)]*)\))?\s*$/i;
const NONE = /^None[:.]\s*([^\n]+)/i;
const NONE_EXAMPLE = 'None: <why nothing a visitor sees changes>';
const KEYWORD = /^(?:when|then|and)\s+/i;

export interface Criterion {
  title: string;
  path: string | null;
  options: Partial<Record<PageOption, boolean>>;
  steps: Step[];
  error: string | null;
}

interface ParsedCriteria {
  criteria: Criterion[];
  problems: string[];
  none: string | null;
}

function readPage(current: Criterion, page: RegExpMatchArray): void {
  current.path = (page[1] ?? '').replace(/^`|`$/g, '');
  for (const option of (page[2] || '').split(',').map((o) => o.trim().toLowerCase()).filter(Boolean)) {
    if (isPageOption(option)) current.options[option] = true;
    else current.error ??= `Unknown page option "${option}" (known: ${PAGE_OPTIONS.join(', ')}).`;
  }
}

function readStep(current: Criterion, text: string): void {
  const parsed = parseStep(text);
  if ('error' in parsed) current.error ??= parsed.error;
  else current.steps.push(parsed);
}

function readLine(criteria: Criterion[], line: string): void {
  const title = line.match(/^\d+[.)]\s+(.*)$/);
  if (title) {
    criteria.push({ title: (title[1] ?? '').replace(/\*\*/g, '').trim(), path: null, options: {}, steps: [], error: null });
    return;
  }
  const current = criteria.at(-1);
  if (!current) return;
  const page = line.match(GIVEN);
  if (page) return readPage(current, page);
  const step = line.match(/^[-*]\s+(.*)$/);
  if (step) readStep(current, step[1] ?? '');
}

function checkCriterion(c: Criterion): void {
  if (!c.path) c.error ??= 'No "Page:" line.';
  else if (!c.path.startsWith('/')) c.error ??= `Page "${c.path}" should be a path on the site, starting with /.`;
  if (c.steps.length === 0) c.error ??= 'No steps.';
}

function countProblems(count: number, text: string): string[] {
  if (count === 0) return [`The "## Criteria" section has no numbered criteria. Number them, or write "${NONE_EXAMPLE}" when nothing a visitor sees changes.`];
  if (count > SOFT_LIMIT && !text.includes(ALLOW_MORE)) {
    return [
      `${count} criteria: looks like two changes, so split the PR. ` +
        `If it really is one change, add ${ALLOW_MORE} to the description.`,
    ];
  }
  return [];
}

export function parseCriteria(body = ''): ParsedCriteria {
  const text = body.replace(/\r\n/g, '\n');
  const section = text.match(/^##\s+Criteria\s*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
  if (!section) {
    return {
      criteria: [],
      problems: [`No "## Criteria" section in the description. Add one, or write "${NONE_EXAMPLE}" under it when nothing a visitor sees changes.`],
      none: null,
    };
  }
  const lines = section[1] ?? '';
  const none = lines.trim().match(NONE);
  if (none) return { criteria: [], problems: [], none: (none[1] ?? '').trim() };

  const criteria: Criterion[] = [];
  for (const raw of lines.split('\n')) {
    const line = raw.trim();
    if (line && !line.startsWith('<!--')) readLine(criteria, line);
  }
  criteria.forEach(checkCriterion);
  return { criteria, problems: countProblems(criteria.length, text), none: null };
}

const quoted = (s: string): string[] => [...s.matchAll(/"([^"]*)"|“([^”]*)”/g)].map((m) => m[1] ?? m[2] ?? '');

const STEPS = {
  'go to': { args: 1, example: 'go to "/education"' },
  click: { args: 1, example: 'click "Copy"' },
  hover: { args: 1, example: 'hover "Copy"' },
  type: { args: 2, example: 'type "hello" into "Search"' },
  press: { args: 1, example: 'press "Enter"' },
  'scroll to': { args: 1, example: 'scroll to "Get in touch"' },
  see: { args: 1, example: 'see "Copied"' },
  'see picture': { args: 1, example: 'see picture "blog-visual-dark"' },
  'not see': { args: 1, example: 'not see "Copied"' },
  wait: { args: 0, example: 'wait 1s' },
} as const;

type Verb = keyof typeof STEPS;
const isVerb = (word: string): word is Verb => word in STEPS;

export type Step =
  | { verb: 'wait'; args: [number]; source: string }
  | { verb: Exclude<Verb, 'wait'>; args: string[]; source: string };

export function parseStep(source: string): Step | { error: string } {
  const s = source.trim().replace(/`/g, '"').replace(KEYWORD, '');
  const verb = Object.keys(STEPS)
    .filter(isVerb)
    .toSorted((a, b) => b.length - a.length)
    .find((v) => s.toLowerCase().startsWith(v + ' ') || s.toLowerCase() === v);
  if (!verb) {
    return { error: `Unknown step "${source}". Known: ${Object.values(STEPS).map((v) => v.example).join('; ')}.` };
  }
  if (verb === 'wait') {
    const m = s.match(/(\d+(?:\.\d+)?)\s*(ms|s)\b/i);
    if (!m) return { error: `"${source}": write the wait as "wait 1s" or "wait 500ms".` };
    const ms = Math.min(5000, Number(m[1]) * ((m[2] ?? '').toLowerCase() === 's' ? 1000 : 1));
    return { verb, args: [ms], source };
  }
  const args = quoted(s.slice(verb.length));
  if (args.length !== STEPS[verb].args) {
    return { error: `"${source}": put the text in quotes, like ${STEPS[verb].example}.` };
  }
  return { verb, args, source };
}

if (import.meta.main) {
  const body = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : (process.env['BODY'] ?? '');
  console.log(parseCriteria(body).criteria.length);
}
