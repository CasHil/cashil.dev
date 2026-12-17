// Reads the acceptance criteria out of a PR description.
//
// The format (agents write it, extracted from the conversation that asked for
// the change):
//
//   ## Criteria
//
//   1. **The copy button confirms the copy**
//      Page: / (phone, dark, nl)
//      - click "Copy"
//      - see "Copied"
//
// Each criterion is a title, a page with optional options in brackets, and the
// steps a visitor takes. See proof/README.md for the steps.
//
// This folder has no imports from the site, so it can move into its own repo.

export const SOFT_LIMIT = 3;
export const ALLOW_MORE = '<!-- proof: allow-more -->';
const PAGE_OPTIONS = new Set(['phone', 'dark', 'nl', 'en']);

// Returns { criteria, warnings }. A criterion with a problem keeps the problem
// in `error`, so the recorder can report it next to the others.
export function parseCriteria(body = '') {
  const text = body.replace(/\r\n/g, '\n');
  const section = text.match(/^##\s+Criteria\s*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
  const warnings = [];
  if (!section) {
    warnings.push('No "## Criteria" section in the description, so there are no clips.');
    return { criteria: [], warnings };
  }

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
    const page = line.match(/^Page:\s*(\S+)(?:\s*\(([^)]*)\))?\s*$/i);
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
    else if (!c.path.startsWith('/')) c.error ??= `Page "${c.path}" should be a path on the site, starting with /.`;
    if (c.steps.length === 0) c.error ??= 'No steps.';
  }
  if (criteria.length === 0) warnings.push('The "## Criteria" section has no numbered criteria.');
  if (criteria.length > SOFT_LIMIT && !text.includes(ALLOW_MORE)) {
    warnings.push(
      `${criteria.length} criteria: looks like two changes, consider splitting the PR. ` +
        `If it really is one change, add ${ALLOW_MORE} to the description.`,
    );
  }
  return { criteria, warnings };
}

const quoted = (s) => [...s.matchAll(/"([^"]*)"|“([^”]*)”/g)].map((m) => m[1] ?? m[2]);

// The steps a visitor can take. Text in quotes is what they see on the page.
export const STEPS = {
  'go to': { args: 1, example: 'go to "/education"' },
  click: { args: 1, example: 'click "Copy"' },
  hover: { args: 1, example: 'hover "Copy"' },
  type: { args: 2, example: 'type "hello" into "Search"' },
  press: { args: 1, example: 'press "Enter"' },
  'scroll to': { args: 1, example: 'scroll to "Get in touch"' },
  see: { args: 1, example: 'see "Copied"' },
  'not see': { args: 1, example: 'not see "Copied"' },
  wait: { args: 0, example: 'wait 1s' },
};

export function parseStep(source) {
  const s = source.trim().replace(/`/g, '"');
  const verb = Object.keys(STEPS)
    .sort((a, b) => b.length - a.length)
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
