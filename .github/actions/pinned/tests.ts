import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandProblem, imageProblem, mcpProblems, rangeProblems, usesProblem } from './check.ts';

const SHA = '3d3c42e5aac5ba805825da76410c181273ba90b1';
const installed = new Set(['wrangler']);
const server = (name: string): string => JSON.stringify({ mcpServers: { files: { command: 'npx', args: ['-y', name] } } });
const loose = (line: string): boolean => commandProblem(line, installed) !== null;

void test('an action needs a commit SHA and the release it stands for', () => {
  assert.match(usesProblem('- uses: actions/checkout@v7') ?? '', /can be moved/);
  assert.match(usesProblem(`- uses: actions/checkout@${SHA}`) ?? '', /which release/);
  assert.equal(usesProblem(`- uses: actions/checkout@${SHA} # v7.0.1`), null);
  assert.match(usesProblem('- uses: docker://alpine:3.24') ?? '', /sha256/);
  assert.equal(usesProblem('- uses: ./.github/actions/pinned'), null);
  assert.match(usesProblem('- uses: CasHil/cashil.dev/.github/actions/mutation-since@main') ?? '', /can be moved/);
  assert.equal(usesProblem(`- uses: CasHil/cashil.dev/.github/actions/mutation-since@${SHA} # main`), null);
});

void test('a loose install fails', () => {
  for (const line of [
    '"audit:ux": "npx -y impeccable detect dist",',
    'npx wrangler-extra@4 deploy',
    '- run: npm install --global @google/gemini-cli',
    'npm install --silent --no-audit',
    'sudo pip install ziglang',
    'uvx ruff check',
    'cargo install cargo-deny',
    'curl -fsSL https://claude.ai/install.sh | bash ||',
    'sh -c "$(curl -fsSL https://raw.githubusercontent.com/ohmyzsh/ohmyzsh/master/tools/install.sh)"',
    'go install example.com/tool@latest',
  ]) assert.ok(loose(line), line);
});

void test('a fixed, locked or own install passes', () => {
  for (const line of [
    '"audit:ux": "npx -y impeccable@4.13.20 detect dist",',
    'npx wrangler deploy',
    'npx --no-install tsc --noEmit',
    'npx --yes -p binaryen@132.0.0 wasm-opt -Oz',
    `npx --yes "$(node -p 'JSON.parse(fs.readFileSync("package.json", "utf8")).packageManager')" install`,
    `npm install --prefix agents --no-save "zod@$(node -p 'require("./package.json").devDependencies.zod')"`,
    'npm install --global @anthropic-ai/claude-code@2.1.353',
    'pip install ziglang==0.17.1 && echo "OLAF_ZIG=python3 -m ziglang" >> "$GITHUB_ENV"',
    'cargo install --git https://github.com/CasHil/olaf-rs --tag v0.2.0 olaf',
    'curl -fsSL https://claude.ai/install.sh | bash -s stable ||',
    'echo "Needs hyperfine (cargo install hyperfine)."',
    '# npx whatever',
  ]) assert.equal(commandProblem(line, installed), null, line);
});

void test('an image needs a version', () => {
  assert.equal(imageProblem('FROM rust:1.97.0-alpine3.24 AS builder', new Set()), null);
  assert.equal(imageProblem('FROM builder', new Set(['builder'])), null);
  assert.ok(imageProblem('FROM alpine', new Set()));
  assert.ok(imageProblem('FROM alpine:latest', new Set()));
});

void test('a package range needs a lockfile', () => {
  const manifest = JSON.stringify({ dependencies: { zod: '^4.6.7', three: '0.187.0' } });
  assert.deepEqual(rangeProblems(manifest, true), []);
  assert.match(rangeProblems(manifest, false).join(), /^zod is \^4\.6\.7/);
});

void test('a tool server needs a version', () => {
  assert.match(mcpProblems(server('@example/files')).join(), /tool server files/);
  assert.deepEqual(mcpProblems(server('@example/files@2.0.1')), []);
});
