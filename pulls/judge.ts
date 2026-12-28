import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { github } from './lib/feed.ts';
import { answerSchema, checkSchema, decide, describe, readAnswer, readCheck, tell } from './lib/judge.ts';
import { behindPins } from './lib/pins.ts';

interface Agent {
  model: string;
  maxUsd: string;
}

const READER: Agent = { model: 'claude-opus-5-6', maxUsd: '3' };
const CHECKER: Agent = { model: 'claude-sonnet-5-6', maxUsd: '1' };
const TIME_LIMIT_MS = 10 * 60_000;

const { REPO: repo = '', NUMBER: number = '', SHA: sha = '', AGENT_GITHUB_TOKEN: token } = process.env;
const target = { repo, number: Number(number), sha };

function ask({ model, maxUsd }: Agent, instructions: string, schema: object): string {
  const args = ['-p', '--model', model, '--restricted', '--strict-mcp-config', '--tools', 'Read,Glob,Grep', '--max-budget-usd', maxUsd, '--no-session-persistence', '--output-format', 'json', '--json-schema', JSON.stringify(schema)];
  return spawnSync('claude', args, { cwd: 'work', input: readFileSync(join(import.meta.dirname, instructions), 'utf8'), encoding: 'utf8', timeout: TIME_LIMIT_MS }).stdout;
}

function judge(): void {
  const { answer, reads } = decide({
    read: () => readAnswer(ask(READER, 'judge.md', answerSchema)),
    check: (problem) => {
      writeFileSync('work/claim.md', problem);
      const found = readCheck(ask(CHECKER, 'lib/check.md', checkSchema));
      rmSync('work/claim.md');
      return found;
    },
  });
  writeFileSync('answer.json', answer ? JSON.stringify({ is_error: false, structured_output: answer }) : '');
  console.log(reads);
}

async function report(): Promise<void> {
  const answer = readAnswer(readFileSync('answer.json', 'utf8'));
  mkdirSync('verdict', { recursive: true });
  if (!answer) {
    console.log('No verdict. The next run asks again.');
    return;
  }
  writeFileSync(`verdict/${repo.replace('/', '-')}-${number}.json`, JSON.stringify({ ...target, description: readFileSync('description.txt', 'utf8'), pass: answer.pass, at: Number(readFileSync('at.txt', 'utf8')), start: readFileSync('start.txt', 'utf8') }));
  console.log(answer.pass ? 'Passed.' : `Not passed: ${await tell(github(token), target, answer.problem)}.`);
}

async function prepare(): Promise<void> {
  writeFileSync('at.txt', String(Date.now()));
  const described = await describe(github(token), target);
  if (!described) {
    console.log('It got new commits. The next run asks again.');
    return;
  }
  const { text, base, description, earlier, start } = described;
  writeFileSync('work/description.md', text);
  if (earlier) writeFileSync('work/earlier.md', earlier);
  const behind = await behindPins(github(token), target);
  if (behind) writeFileSync('work/behind-pins.diff', behind);
  writeFileSync('base.txt', base);
  writeFileSync('description.txt', description);
  writeFileSync('start.txt', start);
}

const STEPS: Record<string, () => Promise<void> | void> = {
  prepare,
  judge,
  report,
};
await STEPS[process.argv[2] ?? '']?.();
