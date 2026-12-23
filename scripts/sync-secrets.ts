import { execFileSync } from 'node:child_process';
import { z } from 'zod';

export const SHARED = ['CLAUDE_CODE_OAUTH_TOKEN', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'CLOUDFLARE_PREVIEW_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'];
const HUB = 'CasHil/cashil.dev';

const repoList = z.array(z.object({ full_name: z.string(), archived: z.boolean(), fork: z.boolean() }));
const dirList = z.array(z.object({ name: z.string(), path: z.string(), type: z.string() }));
const fileContent = z.object({ content: z.string() });

export function usedSecrets(workflow: string): string[] {
  const named = [...workflow.matchAll(/secrets\.([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1] ?? '');
  const proof = workflow.includes(`uses: ${HUB}/.github/workflows/proof.yml@`) ? ['CLOUDFLARE_PREVIEW_TOKEN'] : [];
  return [...new Set([...named, ...proof])];
}

export interface Copy {
  repo: string;
  secret: string;
}

export function plan(uses: Map<string, string[]>, have: (secret: string) => boolean): Copy[] {
  return [...uses].flatMap(([repo, used]) => used.filter((secret) => SHARED.includes(secret) && have(secret)).map((secret) => ({ repo, secret })));
}

function gh(args: string[], input?: string): string {
  return execFileSync('gh', args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });
}

type Api = (path: string) => unknown;

const ghApi: Api = (path) => JSON.parse(gh(['api', path]));

export function targets(api: Api): string[] {
  const repos = repoList.parse(api('user/repos?affiliation=owner&per_page=100'));
  return repos.filter((r) => !r.archived && !r.fork && r.full_name !== HUB).map((r) => r.full_name);
}

export function workflowText(repo: string, api: Api): string {
  try {
    const files = dirList.parse(api(`repos/${repo}/contents/.github/workflows`)).filter((f) => f.type === 'file' && /\.ya?ml$/.test(f.name));
    return files.map((f) => Buffer.from(fileContent.parse(api(`repos/${repo}/contents/${f.path}`)).content, 'base64').toString('utf8')).join('\n');
  } catch {
    return '';
  }
}

const value = (secret: string): string => process.env[secret] ?? '';

if (import.meta.main) {
  const dryRun = process.argv.includes('--dry-run');
  const uses = new Map(targets(ghApi).map((repo) => [repo, usedSecrets(workflowText(repo, ghApi))]));
  const copies = plan(uses, (secret) => value(secret) !== '');
  for (const { repo, secret } of copies) {
    if (!dryRun) gh(['secret', 'set', secret, '--repo', repo], value(secret));
    console.log(`${dryRun ? 'would set' : 'set'} ${secret} in ${repo}`);
  }
  const missing = SHARED.filter((secret) => value(secret) === '');
  if (missing.length) console.log(`Not in ${HUB}, so not copied: ${missing.join(', ')}`);
  console.log(`${copies.length} secret(s) across ${uses.size} repo(s).`);
}
