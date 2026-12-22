import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHARED, plan, usedSecrets } from './sync-secrets.ts';

const WORKFLOWS = '.github/workflows';
const isGithubKey = (secret: string): boolean => secret.endsWith('_GITHUB_TOKEN');

describe('secrets sync', () => {
  it('finds the secrets a workflow uses, once each', () => {
    const yml = 'env:\n  A: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}\n  B: ${{ secrets.GITHUB_TOKEN }}\n  C: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}';
    expect(usedSecrets(yml)).toEqual(['CLAUDE_CODE_OAUTH_TOKEN', 'GITHUB_TOKEN']);
  });

  it('copies only shared secrets the hub has, to the repos that use them', () => {
    const uses = new Map([
      ['CasHil/home', ['CLAUDE_CODE_OAUTH_TOKEN', 'GITHUB_TOKEN']],
      ['CasHil/blog', ['CLOUDFLARE_API_TOKEN', 'GEMINI_API_KEY']],
      ['CasHil/olaf-rs', []],
    ]);
    expect(plan(uses, (s) => s !== 'GEMINI_API_KEY')).toEqual([
      { repo: 'CasHil/home', secret: 'CLAUDE_CODE_OAUTH_TOKEN' },
      { repo: 'CasHil/blog', secret: 'CLOUDFLARE_API_TOKEN' },
    ]);
  });
});

describe('GitHub keys', () => {
  it('gives each workflow only the key of its own kind of work', () => {
    const keys = readdirSync(WORKFLOWS).flatMap((file) =>
      usedSecrets(readFileSync(`${WORKFLOWS}/${file}`, 'utf8')).filter(isGithubKey).map((key) => `${file}: ${key}`),
    );
    expect(keys.toSorted()).toEqual([
      'agent-eval.yml: AGENT_GITHUB_TOKEN',
      'agent-runs.yml: AGENT_GITHUB_TOKEN',
      'doubletake.yml: REVIEW_GITHUB_TOKEN',
      'lesson-check.yml: AGENT_GITHUB_TOKEN',
      'pull-jobs.yml: REVIEW_GITHUB_TOKEN',
      'send-back.yml: AGENT_GITHUB_TOKEN',
      'sync-secrets.yml: REVIEW_GITHUB_TOKEN',
    ]);
  });

  it('never copies a GitHub key to another repo', () => {
    expect(SHARED.filter(isGithubKey)).toEqual([]);
  });
});
