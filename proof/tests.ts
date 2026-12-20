import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCriteria, parseStep, ALLOW_MORE, type Criterion, type Step } from './criteria.ts';
import { comment } from './comment.ts';
import { cropBox } from '../scripts/proof-changes.ts';
import { VIEWS, fileFor, resolveFile, slugFor } from './shoot.ts';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function at<T>(items: T[], index: number): T {
  const item = items[index];
  assert.ok(item !== undefined);
  return item;
}

function stepOf(source: string): Step {
  const step = parseStep(source);
  assert.ok(!('error' in step));
  return step;
}

function errorOf(source: string): string {
  const step = parseStep(source);
  assert.ok('error' in step);
  return step.error;
}

const errors = (criteria: Criterion[]): string[] => criteria.map((c) => c.error ?? '');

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
  const first = at(criteria, 0);
  const second = at(criteria, 1);
  assert.equal(first.title, 'The copy button confirms the copy');
  assert.equal(first.path, '/');
  assert.deepEqual(first.steps.map((s) => [s.verb, s.args]), [['click', ['Copy']], ['see', ['Copied']]]);
  assert.equal(second.path, '/work-experience');
  assert.deepEqual(second.options, { phone: true, nl: true });
  assert.deepEqual(second.steps.map((s) => [s.verb, s.args]), [['scroll to', ['Werkervaring']], ['wait', [1000]]]);
  assert.equal(second.error, null);
});

await test('more than three criteria is a problem, unless the description allows it', () => {
  const many = '## Criteria\n' + [1, 2, 3, 4].map((n) => `${n}. C${n}\n   Page: /\n   - see "x"`).join('\n');
  assert.match(at(parseCriteria(many).problems, 0), /looks like two changes/);
  assert.deepEqual(parseCriteria(many + '\n' + ALLOW_MORE).problems, []);
});

await test('no section, or a section without numbered criteria, is a problem', () => {
  const { criteria, problems } = parseCriteria('## Summary\nx');
  assert.equal(criteria.length, 0);
  assert.match(at(problems, 0), /No "## Criteria"/);
  assert.match(at(parseCriteria('## Criteria\n\nSee the tests.\n').problems, 0), /no numbered criteria/);
});

await test('"None:" with a reason is a choice, not a problem, and the comment shows the reason', () => {
  const parsed = parseCriteria('## Criteria\n\nNone: nothing on the site changes.\n\n## Evidence\n');
  assert.deepEqual(parsed.problems, []);
  assert.equal(parsed.none, 'nothing on the site changes.');
  const { markdown, ok } = comment({ ...parsed, criteria: [] }, 'https://clips', 'https://preview', 'abcdef123');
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
  const [noPage = '', unknownStep = '', unknownOption = ''] = errors(criteria);
  assert.match(noPage, /No "Page:"/);
  assert.match(unknownStep, /Unknown step/);
  assert.match(unknownOption, /Unknown page option "tablet"/);
});

await test('steps need their text in quotes', () => {
  assert.deepEqual(stepOf('type "hi" into "Search"').args, ['hi', 'Search']);
  assert.match(errorOf('click Copy'), /in quotes/);
  assert.equal(stepOf('not see "Copied"').verb, 'not see');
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
  const first = at(criteria, 0);
  assert.equal(first.error, null);
  assert.equal(first.path, '/');
  assert.deepEqual(first.options, { phone: true, kept: true });
  assert.deepEqual(first.steps.map((s) => [s.verb, s.args]), [['click', ['Copy']], ['see', ['Copied']], ['not see', ['Error']]]);
});

await test('"see picture" names a picture by part of its file name, so picture-only changes get a criterion', () => {
  const step = stepOf('Then see picture "blog-visual-dark"');
  assert.equal(step.verb, 'see picture');
  assert.deepEqual(step.args, ['blog-visual-dark']);
  assert.equal(stepOf('see "picture"').verb, 'see');
  assert.match(errorOf('see picture blog'), /in quotes/);
});

await test('shoot: a route names its screenshot by its words, hash routes included', () => {
  assert.equal(slugFor('/'), 'home');
  assert.equal(slugFor('/work-experience'), 'work-experience');
  assert.equal(slugFor('/#/mandelbrot'), 'mandelbrot');
  assert.equal(fileFor(0, '/#/julia', at(VIEWS, 2)), '01_julia_mobile_light.png');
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

await test('a proof crop shows the first change, never taller than it is wide, so a whole page never shrinks into one picture', () => {
  const pad = { x: 120, y: 48 };
  const size = { width: 780, height: 6000 };
  assert.deepEqual(cropBox({ x0: 0, y0: 100, x1: 779, y1: 5000 }, size, pad), { x: 0, y: 52, w: 780, h: 780 });
  assert.deepEqual(cropBox({ x0: 300, y0: 200, x1: 340, y1: 230 }, size, pad), { x: 180, y: 152, w: 281, h: 127 });
  assert.deepEqual(cropBox({ x0: 10, y0: 10, x1: 20, y1: 5990 }, { width: 780, height: 6000 }, pad), { x: 0, y: 0, w: 141, h: 141 });
  assert.deepEqual(cropBox({ x0: 0, y0: 5950, x1: 779, y1: 5999 }, size, pad), { x: 0, y: 5902, w: 780, h: 98 });
});
