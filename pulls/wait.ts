import { setTimeout as sleep } from 'node:timers/promises';
import { github } from './lib/feed.ts';
import { openNotes } from './lib/notes.ts';
import { latestFrom } from './lib/pocket.ts';
import { reasonToRun } from './lib/wait.ts';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEW_GITHUB_TOKEN: githubToken, AGENT_GITHUB_TOKEN: agentToken, START_TOKEN: startToken } = process.env;
const reason = await reasonToRun({ api: github(githubToken), agent: github(agentToken), store: latestFrom(await openNotes({ account, token })), now: Date.now, sleep, lastRunFailed: process.env['LAST_RUN'] === 'failure' });
console.log(reason ? `Starting the pull jobs: ${reason}.` : 'Nothing to wait for.');
if (reason) {
  const started = await github(startToken)('CasHil/cashil.dev', '/actions/workflows/pull-jobs.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
  if (!started.ok) throw new Error(`GitHub answered ${started.status} to starting the pull jobs.`);
}
