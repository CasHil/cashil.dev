import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHARED, plan, targets, usedSecrets, workflowText } from './sync-secrets.ts';

const WORKFLOWS = '.github/workflows';
const encode = (text: string) => ({ content: Buffer.from(text).toString('base64') });
const notFound = (): unknown => {
  throw new Error('404');
};
const workflowApi = (path: string): unknown => {
  if (path.endsWith('/contents/.github/workflows')) {
    return [
      { name: 'a.yml', path: '.github/workflows/a.yml', type: 'file' },
      { name: 'b.yaml', path: '.github/workflows/b.yaml', type: 'file' },
      { name: 'notes.md', path: '.github/workflows/notes.md', type: 'file' },
      { name: 'sub.yml', path: '.github/workflows/sub.yml', type: 'dir' },
    ];
  }
  return encode(path.endsWith('a.yml') ? 'one' : 'two');
};
const isGithubKey = (secret: string): boolean => secret.endsWith('_GITHUB_TOKEN');

describe('secrets sync', () => {
  it('finds the secrets a workflow uses, once each', () => {
    const yml = 'env:\n  A: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}\n  B: ${{ secrets.GITHUB_TOKEN }}\n  C: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}';
    expect(usedSecrets(yml)).toEqual(['CLAUDE_CODE_OAUTH_TOKEN', 'GITHUB_TOKEN']);
  });

  it('counts the preview key for a repo that calls the shared proof workflow', () => {
    expect(usedSecrets('uses: CasHil/cashil.dev/.github/workflows/proof.yml@main\nsecrets: inherit')).toEqual(['CLOUDFLARE_PREVIEW_TOKEN']);
  });

  it('copies only shared secrets the hub has, to the repos that use them', () => {
    const uses = new Map([
      ['CasHil/home', ['CLAUDE_CODE_OAUTH_TOKEN', 'GITHUB_TOKEN']],
      ['CasHil/blog', ['CLOUDFLARE_PREVIEW_TOKEN', 'GEMINI_API_KEY']],
      ['CasHil/olaf-rs', []],
    ]);
    expect(plan(uses, (s) => s !== 'GEMINI_API_KEY')).toEqual([
      { repo: 'CasHil/home', secret: 'CLAUDE_CODE_OAUTH_TOKEN' },
      { repo: 'CasHil/blog', secret: 'CLOUDFLARE_PREVIEW_TOKEN' },
    ]);
  });
});

describe('reading GitHub', () => {
  const repos = [
    { full_name: 'CasHil/cashil.dev', archived: false, fork: false },
    { full_name: 'CasHil/home', archived: false, fork: false },
    { full_name: 'CasHil/old', archived: true, fork: false },
    { full_name: 'CasHil/forked', archived: false, fork: true },
  ];

  it('targets live, owned, unforked repos other than the hub', () => {
    expect(targets(() => repos)).toEqual(['CasHil/home']);
  });

  it('joins the YAML workflows of a repo, decoded from base64', () => {
    expect(workflowText('CasHil/home', workflowApi)).toBe('one\ntwo');
  });

  it('reads a repo without workflows as no text', () => {
    expect(workflowText('CasHil/home', notFound)).toBe('');
  });
});

it('names who may log in to the review app in the workflow, where a change needs the owner of the checks', () => {
  expect(readFileSync(`${WORKFLOWS}/doubletake.yml`, 'utf8')).toMatch(/^ +REVIEWER_EMAILS: hello@cashil\.dev$/m);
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
      'exam.yml: AGENT_GITHUB_TOKEN',
      'lesson-check.yml: AGENT_GITHUB_TOKEN',
      'pull-jobs-wait.yml: AGENT_GITHUB_TOKEN',
      'pull-jobs-wait.yml: REVIEW_GITHUB_TOKEN',
      'pull-jobs.yml: AGENT_GITHUB_TOKEN',
      'pull-jobs.yml: REVIEW_GITHUB_TOKEN',
      'send-back.yml: AGENT_GITHUB_TOKEN',
      'sync-secrets.yml: REVIEW_GITHUB_TOKEN',
      'upkeep.yml: AGENT_GITHUB_TOKEN',
    ]);
  });

  it('uses the key that can approve and merge only in jobs that GitHub limits to main', () => {
    const open = readdirSync(WORKFLOWS).filter((file) => {
      const text = readFileSync(`${WORKFLOWS}/${file}`, 'utf8');
      return usedSecrets(text).includes('REVIEW_GITHUB_TOKEN') && !/environment:\n +name: main-only\n/.test(text);
    });
    expect(open).toEqual([]);
  });

  it('uses the key of the live sites only in jobs that GitHub limits to main', () => {
    const users = readdirSync(WORKFLOWS).filter((file) => usedSecrets(readFileSync(`${WORKFLOWS}/${file}`, 'utf8')).includes('CLOUDFLARE_API_TOKEN'));
    expect(users).toEqual(['ci.yml', 'pull-jobs.yml']);
    const [, pulls = '', judge = '', merge = ''] = readFileSync(`${WORKFLOWS}/pull-jobs.yml`, 'utf8').split(/\n {2}(?:pulls|judge|merge):\n/);
    expect([pulls, judge, merge].map((job) => job.includes('CLOUDFLARE_API_TOKEN'))).toEqual([true, false, true]);
    for (const job of [pulls, merge]) expect(job).toMatch(/environment:\n +name: main-only\n/);
    expect(SHARED).not.toContain('CLOUDFLARE_API_TOKEN');
    const [check = '', preview = ''] = readFileSync(`${WORKFLOWS}/ci.yml`, 'utf8').split('\n  preview:\n');
    expect(check).toMatch(/environment:\n +name: \$\{\{ github\.event_name != 'pull_request' && 'main-only' \|\| '' \}\}\n/);
    expect(preview).not.toContain('CLOUDFLARE_API_TOKEN');
  });

  it('never copies a GitHub key to another repo', () => {
    expect(SHARED.filter(isGithubKey)).toEqual([]);
  });
});
