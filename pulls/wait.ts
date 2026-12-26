import { setTimeout as sleep } from 'node:timers/promises';
import { github } from './lib/feed.ts';
import { openNotes } from './lib/notes.ts';
import { latestFrom } from './lib/pocket.ts';
import { reasonToRun, startNextRun } from './lib/wait.ts';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEW_GITHUB_TOKEN: githubToken, AGENT_GITHUB_TOKEN: agentToken } = process.env;
const reason = await reasonToRun({ api: github(githubToken), agent: github(agentToken), store: latestFrom(await openNotes({ account, token })), now: Date.now, sleep, lastRunFailed: process.env['LAST_RUN'] === 'failure' });
console.log(reason ? `Starting the pull jobs: ${reason}.` : 'Nothing to wait for.');
if (reason) await startNextRun(github(githubToken));
