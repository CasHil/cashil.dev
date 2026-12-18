import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCriteria, parseStep, ALLOW_MORE } from './criteria.mjs';
import { comment } from './comment.mjs';
import { VIEWS, fileFor, resolveFile, slugFor } from './shoot.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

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
  const { criteria, problems } = parseCriteria(body);
  assert.deepEqual(problems, []);
  assert.equal(criteria.length, 2);
  assert.equal(criteria[0].title, 'The copy button confirms the copy');
  assert.equal(criteria[0].path, '/');
  assert.deepEqual(criteria[0].steps.map((s) => [s.verb, s.args]), [['click', ['Copy']], ['see', ['Copied']]]);
  assert.equal(criteria[1].path, '/work-experience');
  assert.deepEqual(criteria[1].options, { phone: true, nl: true });
  assert.deepEqual(criteria[1].steps.map((s) => [s.verb, s.args]), [['scroll to', ['Werkervaring']], ['wait', [1000]]]);
  assert.equal(criteria[1].error, null);
});

await test('more than three criteria is a problem, unless the description allows it', () => {
  const many = '## Criteria\n' + [1, 2, 3, 4].map((n) => `${n}. C${n}\n   Page: /\n   - see "x"`).join('\n');
  assert.match(parseCriteria(many).problems[0], /looks like two changes/);
  assert.deepEqual(parseCriteria(many + '\n' + ALLOW_MORE).problems, []);
});

await test('no section, or a section without numbered criteria, is a problem', () => {
  const { criteria, problems } = parseCriteria('## Summary\nx');
  assert.equal(criteria.length, 0);
  assert.match(problems[0], /No "## Criteria"/);
  assert.match(parseCriteria('## Criteria\n\nSee the tests.\n').problems[0], /no numbered criteria/);
});

await test('"None:" with a reason is a choice, not a problem, and the comment shows the reason', () => {
  const parsed = parseCriteria('## Criteria\n\nNone: nothing on the site changes.\n\n## Evidence\n');
  assert.deepEqual(parsed.problems, []);
  assert.equal(parsed.none, 'nothing on the site changes.');
  const { markdown, ok } = comment(parsed, 'https://clips', 'https://preview', 'abcdef123');
  assert.equal(ok, true);
  assert.match(markdown, /### No criteria\nNothing on the site changes\./);
});

await test('a problem fails the comment even when every criterion holds', () => {
  const results = { problems: ['split the PR'], criteria: [{ n: 1, title: 'A', path: '/', options: {}, steps: [], ok: true, error: null, clip: null }] };
  const { markdown, ok } = comment(results, 'https://clips', 'https://preview', 'abcdef123');
  assert.equal(ok, false);
  assert.match(markdown, /### ❌ 1 of 1 criteria hold/);
  assert.match(markdown, /> \[!CAUTION\]\n> split the PR/);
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
    problems: [],
    criteria: [
      { n: 1, title: 'A', path: '/', options: {}, steps: ['see "x"'], ok: true, error: null, clip: '1.gif' },
      { n: 2, title: 'B', path: '/', options: { phone: true }, steps: ['see "y"'], ok: false, error: 'Expected to see "y"', clip: '2.gif' },
    ],
  };
  const { markdown, ok } = comment(results, 'https://clips', 'https://preview', 'abcdef123');
  assert.equal(ok, false);
  assert.match(markdown, /### ❌ 1 of 2 criteria hold/);
  assert.match(markdown, /#### ✅ 1\. A\n<sub>Given `\/` · see "x"<\/sub>/);
  assert.match(markdown, /> \[!CAUTION\]\n> Expected to see "y"/);
  assert.match(markdown, /src="https:\/\/clips\/1.gif" width="720"/);
  assert.match(markdown, /src="https:\/\/clips\/2.gif" width="320"/);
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

await test('"see picture" names a picture by part of its file name, so picture-only changes get a criterion', () => {
  const step = parseStep('Then see picture "blog-visual-dark"');
  assert.equal(step.verb, 'see picture');
  assert.deepEqual(step.args, ['blog-visual-dark']);
  assert.equal(parseStep('see "picture"').verb, 'see');
  assert.match(parseStep('see picture blog').error, /in quotes/);
});

await test('shoot: a route names its screenshot by its words, hash routes included', () => {
  assert.equal(slugFor('/'), 'home');
  assert.equal(slugFor('/work-experience'), 'work-experience');
  assert.equal(slugFor('/#/mandelbrot'), 'mandelbrot');
  assert.equal(fileFor(0, '/#/julia', VIEWS[2]), '01_julia_mobile_light.png');
});

await test('shoot: a path finds its file, its .html or its folder index, and nothing outside dist', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shoot-'));
  fs.writeFileSync(path.join(root, 'index.html'), '');
  fs.writeFileSync(path.join(root, 'about.html'), '');
  fs.mkdirSync(path.join(root, 'les'));
  fs.writeFileSync(path.join(root, 'les', 'index.html'), '');
  assert.equal(resolveFile(root, '/'), path.join(root, 'index.html'));
  assert.equal(resolveFile(root, '/about?x=1'), path.join(root, 'about.html'));
  assert.equal(resolveFile(root, '/les/'), path.join(root, 'les', 'index.html'));
  assert.equal(resolveFile(root, '/../../etc/passwd'), null);
  const sibling = `${root}-other`;
  fs.mkdirSync(sibling);
  fs.writeFileSync(path.join(sibling, 'index.html'), '');
  assert.equal(resolveFile(root, `/../${path.basename(sibling)}/index.html`), null);
});
