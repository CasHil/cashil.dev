import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newComments } from './check.ts';
import { commentsIn } from './comments.ts';

const found = (path: string, source: string): string[] => commentsIn(path, source).flatMap(({ lines }) => lines);
const fails = (path: string, after: string, before = ''): boolean => newComments([{ path, before, after }]).length > 0;

void test('finds comments in every language', () => {
  for (const [path, source] of [
    ['a.ts', 'const a = 1; // why'],
    ['a.tsx', 'const a = <p>{/* why */}</p>;'],
    ['a.css', 'p { color: red; } /* why */'],
    ['a.py', 'a = 1  # why'],
    ['a.sh', 'cat <<EOF\n# text\nEOF\na=1 # why'],
    ['a.rs', "let quote = '\"'; // why"],
    ['a.sql', 'select 1; -- why'],
    ['a.vue', '<script setup>\nconst a = "<!-- no -->";\n</script>\n<template><!-- why --></template>'],
    ['a.svelte', '<script>let a; // why\n</script><p>// text</p>'],
  ] as const) assert.deepEqual(found(path, source), ['why'], path);
});

void test('leaves text, patterns and code shown to a reader alone', () => {
  for (const [path, source] of [
    ['a.ts', 'const lesson = `// one ${pick({ a: `// two` })} // three`;'],
    ['a.ts', 'const url = "https://cashil.dev"; const slashes = /[/]\\/\\/"/.test(url);'],
    ['a.tsx', "const a = <p>Don't</p>; const b = '/* text */';"],
    ['a.py', 'a = """\n# text\n"""\nb = "#fff"'],
    ['a.rs', 'let a = r#"// "text" "#; let b: &\'static str = "// text";'],
    ['a.sh', 'echo "${#list}" a#b \'# text\''],
  ] as const) assert.deepEqual(found(path, source), [], source);
});

void test('a new comment fails, whatever reason it gives', () => {
  assert.ok(fails('a.ts', '// Loop over the users\nfor (const user of users) greet(user);'));
  assert.ok(fails('a.ts', '// IMPORTANT: do not remove, the cache breaks\nwarm();'));
  assert.ok(fails('a.ts', '// oxlint-disable-next-line no-shadow -- fine for now\nconst a = 1;'));
  assert.ok(fails('a.ts', '// Stryker disable next-line all\nconst a = 1;'));
  assert.ok(fails('a.rs', '/// Adds one.\npub(crate) fn add() {}'));
});

void test('the exceptions pass', () => {
  assert.ok(!fails('a.ts', '// Safari reads no list without bullets:\n// https://bugs.webkit.org/show_bug.cgi?id=170179\nconst a = 1;'));
  for (const text of ['Copyright 2026 Casper Hildebrand', 'prettier-ignore']) assert.ok(!fails('a.ts', `/* ${text} */\nconst a = 1;`));
  assert.ok(!fails('a.ts', '// Stryker disable next-line all: the loop never ends without it\nconst a = 1;'));
  assert.ok(!fails('a.sh', '#!/usr/bin/env bash\n\n# latest on purpose: visitors want the newest\nget latest'));
  assert.ok(!fails('a.rs', '/// Adds one.\n#[inline]\npub fn add() {}'));
  assert.ok(!fails('a.rs', '// SAFETY: the pointer is valid.\nunsafe { read(p) }'));
  assert.ok(!fails('src/lib.rs', '//! Finds songs.'));
});

void test('an old comment may stay, shrink or move, but not change', () => {
  const old = '// one\n// two\nconst a = 1;';
  assert.ok(!fails('a.ts', `const b = 2;\n${old}`, old));
  assert.ok(!fails('a.ts', '// two\nconst a = 1;', old));
  assert.ok(fails('a.ts', '// one\n// three\nconst a = 1;', old));
  assert.ok(fails('a.ts', `${old}\n${old}`, old));
  assert.deepEqual(newComments([{ path: 'b.ts', before: '', after: old }, { path: 'a.ts', before: old, after: '' }]), []);
});

void test('checks what a branch adds and skips the files in .allow-comments', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'comments-'));
  t.after(() => rmSync(repo, { recursive: true }));
  const git = (...args: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: repo, encoding: 'utf8' });
  const commit = (path: string, text: string): void => {
    writeFileSync(join(repo, path), text);
    git('add', '.');
    git('commit', '-qm', path);
  };
  const check = (...target: string[]): ReturnType<typeof spawnSync> => spawnSync('node', [join(import.meta.dirname, 'check.ts'), ...target], { cwd: repo, encoding: 'utf8' });
  git('init', '-qb', 'main');
  commit('old.ts', '// old\nconst a = 1;\n');
  git('switch', '-qc', 'topic');
  git('mv', 'old.ts', 'new.ts');
  commit('page.html', '<!-- not code -->');
  assert.equal(check('main').status, 0);
  commit('added.ts', 'const b = 2;\n// new\n');
  const failed = check('main');
  assert.equal(failed.status, 1);
  assert.match(String(failed.stderr), /^added\.ts:2 {2}new$/m);
  assert.match(String(check().stderr), /^added\.ts:2 {2}new$/m, 'without origin/main it compares with the first parent');
  commit('later.ts', 'const c = 3;\n');
  assert.equal(check().status, 0, 'the comment is older than the first parent');
  assert.equal(check('main').status, 1);
  git('update-ref', 'refs/remotes/origin/main', 'main');
  assert.equal(check().status, 1, 'with origin/main it compares with that');
  commit('.allow-comments', '# Written by a generator\nadded.*\n');
  assert.equal(check('main').status, 0);
});
