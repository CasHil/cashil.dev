import { describe, expect, it } from 'vitest';
import { plan, usedSecrets } from './sync-secrets.ts';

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
