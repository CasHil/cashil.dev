import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Revert } from './undo.ts';

const AUTHOR = { name: 'Casper Hildebrand', email: '42659828+CasHil@users.noreply.github.com' };

function settings(token: string): NodeJS.ProcessEnv {
  const login = Buffer.from(`x-access-token:${token}`).toString('base64');
  const config = [['http.https://github.com/.extraheader', `Authorization: Basic ${login}`], ['user.name', AUTHOR.name], ['user.email', AUTHOR.email], ['core.hooksPath', '/dev/null']];
  return {
    ...process.env,
    GIT_CONFIG_COUNT: String(config.length),
    ...Object.fromEntries(config.flatMap(([key, value], i) => [[`GIT_CONFIG_KEY_${i}`, key], [`GIT_CONFIG_VALUE_${i}`, value]])),
  };
}

export function reverter(token: string, host = 'https://github.com'): Revert {
  return ({ repo, sha, onto, branch, message }) => {
    const folder = mkdtempSync(join(tmpdir(), 'undo-'));
    const git = (...args: string[]): string => {
      const { status, stdout } = spawnSync('git', args, { cwd: folder, env: settings(token), encoding: 'utf8' });
      if (status !== 0) throw new Error(`git ${args[0] ?? ''} failed`);
      return stdout;
    };
    git('clone', '--quiet', '--filter=blob:none', '--branch', onto, `${host}/${repo}.git`, '.');
    const parents = git('rev-list', '--parents', '-n', '1', sha).trim().split(' ').length - 1;
    git('revert', '--no-commit', ...(parents > 1 ? ['-m', '1'] : []), sha);
    git('commit', '--quiet', '-m', message);
    git('push', '--quiet', '--force', 'origin', `HEAD:refs/heads/${branch}`);
  };
}
