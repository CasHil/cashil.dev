import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { isDoor } from './doors.ts';

const NEW_FILES = ['.new-tool.yaml', 'new.config.ts', 'pulls/lib/new.ts', 'agents/new.ts', 'upkeep/lib/new.ts', 'styles/new/rule.yml', 'functions/tsconfig.json', '.github/workflows/new.yml', 'src/components/New.tsx', 'public/new.svg', 'NEW.md'];

function owned(files: string[]): string[] {
  const rules = readFileSync('.github/CODEOWNERS', 'utf8').trim().split('\n').map((line) => line.split(/\s+/));
  const empty = mkdtempSync(join(tmpdir(), 'codeowners-'));
  const ignore = join(empty, 'rules');
  spawnSync('git', ['init', '--quiet'], { cwd: empty });
  writeFileSync(ignore, rules.map(([pattern, owner]) => `${owner ? '' : '!'}${pattern ?? ''}`).join('\n'));
  const matched = spawnSync('git', ['-c', `core.excludesFile=${ignore}`, 'check-ignore', '--no-index', '--verbose', '--stdin'], { cwd: empty, encoding: 'utf8', input: files.join('\n') });
  return matched.stdout.trim().split('\n').map((line) => line.split('\t')).filter(([rule = '']) => rule.startsWith(ignore) && !/:\d+:!/.test(rule)).map(([, file = '']) => file);
}

test('GitHub asks Casper to review exactly the files that count as checks', () => {
  const files = [...spawnSync('git', ['ls-files'], { encoding: 'utf8' }).stdout.trim().split('\n'), ...NEW_FILES];
  expect(owned(files).toSorted()).toEqual(files.filter(isDoor).toSorted());
});
