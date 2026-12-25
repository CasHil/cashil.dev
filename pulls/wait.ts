import { setTimeout as sleep } from 'node:timers/promises';
import { github } from './lib/feed.ts';
import { kvStore } from './lib/kv.ts';
import { reasonToRun } from './lib/wait.ts';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEW_GITHUB_TOKEN: githubToken, AGENT_GITHUB_TOKEN: agentToken } = process.env;
const api = github(githubToken);
const reason = await reasonToRun({ api, agent: github(agentToken), store: await kvStore({ account, token }), now: Date.now, sleep, lastRunFailed: process.env['LAST_RUN'] === 'failure' });
console.log(reason ? `Starting the pull jobs: ${reason}.` : 'Nothing to wait for.');
if (reason) {
  const started = await api('CasHil/cashil.dev', '/actions/workflows/pull-jobs.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
  if (!started.ok) throw new Error(`GitHub answered ${started.status} to starting the pull jobs.`);
}
