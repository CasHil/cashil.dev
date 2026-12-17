import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCriteria, parseStep, ALLOW_MORE } from './criteria.mjs';
import { comment } from './comment.mjs';

const body = `## Summary

One line.

## Criteria

1. **The copy button confirms the copy**
   Page: /
   - click "Copy"
   - see "Copied"

2. Dutch on a phone
   Page: \`/work-experience\` (phone, nl)
   - scroll to “Werkervaring”
   - wait 1s

## Evidence

Clips below.
`;

await test('reads titles, pages, options and steps, and stops at the next heading', () => {
  const { criteria, warnings } = parseCriteria(body);
  assert.deepEqual(warnings, []);
  assert.equal(criteria.length, 2);
  assert.equal(criteria[0].title, 'The copy button confirms the copy');
  assert.equal(criteria[0].path, '/');
  assert.deepEqual(criteria[0].steps.map((s) => [s.verb, s.args]), [['click', ['Copy']], ['see', ['Copied']]]);
  assert.equal(criteria[1].path, '/work-experience');
  assert.deepEqual(criteria[1].options, { phone: true, nl: true });
  assert.deepEqual(criteria[1].steps.map((s) => [s.verb, s.args]), [['scroll to', ['Werkervaring']], ['wait', [1000]]]);
  assert.equal(criteria[1].error, null);
});

await test('more than three criteria warns, unless the description allows it', () => {
  const many = '## Criteria\n' + [1, 2, 3, 4].map((n) => `${n}. C${n}\n   Page: /\n   - see "x"`).join('\n');
  assert.match(parseCriteria(many).warnings[0], /looks like two changes/);
  assert.deepEqual(parseCriteria(many + '\n' + ALLOW_MORE).warnings, []);
});

await test('no section warns and gives no criteria', () => {
  const { criteria, warnings } = parseCriteria('## Summary\nx');
  assert.equal(criteria.length, 0);
  assert.match(warnings[0], /No "## Criteria"/);
});

await test('a broken criterion carries its error instead of failing the rest', () => {
  const { criteria } = parseCriteria('## Criteria\n1. A\n   - see "x"\n2. B\n   Page: /\n   - dance "x"\n3. C\n   Page: / (tablet)\n   - see "x"');
  assert.match(criteria[0].error, /No "Page:"/);
  assert.match(criteria[1].error, /Unknown step/);
  assert.match(criteria[2].error, /Unknown page option "tablet"/);
});

await test('steps need their text in quotes', () => {
  assert.deepEqual(parseStep('type "hi" into "Search"').args, ['hi', 'Search']);
  assert.match(parseStep('click Copy').error, /in quotes/);
  assert.equal(parseStep('not see "Copied"').verb, 'not see');
});

await test('the comment shows each clip and fails when one does not hold', () => {
  const results = {
    warnings: [],
    criteria: [
      { n: 1, title: 'A', path: '/', options: {}, steps: ['see "x"'], ok: true, error: null, clip: '1.gif' },
      { n: 2, title: 'B', path: '/', options: { phone: true }, steps: ['see "y"'], ok: false, error: 'Expected to see "y"', clip: '2.gif' },
    ],
  };
  const { markdown, ok } = comment(results, 'https://clips', 'https://preview', 'abcdef123');
  assert.equal(ok, false);
  assert.match(markdown, /1 of 2 hold/);
  assert.match(markdown, /src="https:\/\/clips\/1.gif" width="560"/);
  assert.match(markdown, /src="https:\/\/clips\/2.gif" width="300"/);
});

await test('reads Given, When and Then as the page and the steps', () => {
  const { criteria } = parseCriteria(`## Criteria

1. **The copy button confirms the copy**
   Given / (phone, kept)
   - When click "Copy"
   - Then see "Copied"
   - And not see "Error"
`);
  assert.equal(criteria[0].error, null);
  assert.equal(criteria[0].path, '/');
  assert.deepEqual(criteria[0].options, { phone: true, kept: true });
  assert.deepEqual(criteria[0].steps.map((s) => [s.verb, s.args]), [['click', ['Copy']], ['see', ['Copied']], ['not see', ['Error']]]);
});
