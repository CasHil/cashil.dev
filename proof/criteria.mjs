
const SOFT_LIMIT = 3;
export const ALLOW_MORE = '<!-- proof: allow-more -->';
const PAGE_OPTIONS = new Set(['phone', 'dark', 'nl', 'en', 'kept']);
const GIVEN = /^(?:Page:|Given(?:\s+page)?)\s*(\S+)(?:\s*\(([^)]*)\))?\s*$/i;
const NONE = /^None[:.]\s*([^\n]+)/i;
const NONE_EXAMPLE = 'None: <why nothing a visitor sees changes>';
const KEYWORD = /^(?:when|then|and)\s+/i;

export function parseCriteria(body = '') {
  const text = body.replace(/\r\n/g, '\n');
  const section = text.match(/^##\s+Criteria\s*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
  const problems = [];
  if (!section) {
    problems.push(`No "## Criteria" section in the description. Add one, or write "${NONE_EXAMPLE}" under it when nothing a visitor sees changes.`);
    return { criteria: [], problems, none: null };
  }
  const none = section[1].trim().match(NONE);
  if (none) return { criteria: [], problems, none: none[1].trim() };

  const criteria = [];
  let current = null;
  for (const raw of section[1].split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('<!--')) continue;
    const title = line.match(/^\d+[.)]\s+(.*)$/);
    if (title) {
      current = { title: title[1].replace(/\*\*/g, '').trim(), path: null, options: {}, steps: [], error: null };
      criteria.push(current);
      continue;
    }
    if (!current) continue;
    const page = line.match(GIVEN);
    if (page) {
      current.path = page[1].replace(/^`|`$/g, '');
      for (const option of (page[2] || '').split(',').map((o) => o.trim().toLowerCase()).filter(Boolean)) {
        if (PAGE_OPTIONS.has(option)) current.options[option] = true;
        else current.error ??= `Unknown page option "${option}" (known: ${[...PAGE_OPTIONS].join(', ')}).`;
      }
      continue;
    }
    const step = line.match(/^[-*]\s+(.*)$/);
    if (step) {
      const parsed = parseStep(step[1]);
      if (parsed.error) current.error ??= parsed.error;
      else current.steps.push(parsed);
    }
  }

  for (const c of criteria) {
    if (!c.path) c.error ??= 'No "Page:" line.';
    else if (!c.path.startsWith('/')) c.error ??= `Page "${String(c.path)}" should be a path on the site, starting with /.`;
    if (c.steps.length === 0) c.error ??= 'No steps.';
  }
  if (criteria.length === 0) problems.push(`The "## Criteria" section has no numbered criteria. Number them, or write "${NONE_EXAMPLE}" when nothing a visitor sees changes.`);
  if (criteria.length > SOFT_LIMIT && !text.includes(ALLOW_MORE)) {
    problems.push(
      `${criteria.length} criteria: looks like two changes, so split the PR. ` +
        `If it really is one change, add ${ALLOW_MORE} to the description.`,
    );
  }
  return { criteria, problems, none: null };
}

const quoted = (s) => [...s.matchAll(/"([^"]*)"|“([^”]*)”/g)].map((m) => m[1] ?? m[2]);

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
};

export function parseStep(source) {
  const s = source.trim().replace(/`/g, '"').replace(KEYWORD, '');
  const verb = Object.keys(STEPS)
    .toSorted((a, b) => b.length - a.length)
    .find((v) => s.toLowerCase().startsWith(v + ' ') || s.toLowerCase() === v);
  if (!verb) {
    return { error: `Unknown step "${source}". Known: ${Object.values(STEPS).map((v) => v.example).join('; ')}.` };
  }
  if (verb === 'wait') {
    const m = s.match(/(\d+(?:\.\d+)?)\s*(ms|s)\b/i);
    if (!m) return { error: `"${source}": write the wait as "wait 1s" or "wait 500ms".` };
    const ms = Math.min(5000, Number(m[1]) * (m[2].toLowerCase() === 's' ? 1000 : 1));
    return { verb, args: [ms], source };
  }
  const args = quoted(s.slice(verb.length));
  if (args.length !== STEPS[verb].args) {
    return { error: `"${source}": put the text in quotes, like ${STEPS[verb].example}.` };
  }
  return { verb, args, source };
}
