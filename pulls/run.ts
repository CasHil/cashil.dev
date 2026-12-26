import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { rememberedAnswers } from './lib/answers.ts';
import { autofix } from './lib/autofix.ts';
import { cleanBranches } from './lib/branches.ts';
import { evening } from './lib/evening.ts';
import { feed, github } from './lib/feed.ts';
import { cleanDescriptions } from './lib/footer.ts';
import { reverter } from './lib/git.ts';
import { kvStore } from './lib/kv.ts';
import { readNumbers, track, undoneLately } from './lib/metrics.ts';
import { learn } from './lib/learn.ts';
import { publish } from './lib/report.ts';
import { untilSettled } from './lib/settle.ts';
import { MERGES_WIDELY } from './lib/switch.ts';
import { lookAfter, saveWatched } from './lib/undo.ts';
import { mergeUnreviewed, readAgainOnceUndone, remember, sorted } from './lib/unreviewed.ts';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, REVIEW_GITHUB_TOKEN: githubToken = '', AGENT_GITHUB_TOKEN: agentToken, GITHUB_OUTPUT: output, VERDICTS: verdicts } = process.env;
await sleep(await untilSettled(github(agentToken), Date.now()));
const store = await kvStore({ account, token });
const answers = await rememberedAnswers(store);
const api = github(githubToken, answers.fetcher);
const say = (lines: string[]): void => { for (const line of lines) console.log(line); };

if (verdicts) for (const file of readdirSync(verdicts, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.json'))) await remember(store, readFileSync(join(verdicts, file), 'utf8'));

const cards = await feed(api);
const jobs = { api, agent: github(agentToken), store, fetcher: fetch, now: Date.now(), widely: MERGES_WIDELY, open: cards };
const { watching, undone, said } = await lookAfter({ ...jobs, revert: reverter(githubToken) });
const standing = await readAgainOnceUndone(store, undone, cards);
await saveWatched(store, watching);
say(said);
const lesson = await learn(jobs, [...undone, ...await undoneLately(store, jobs.now)]);
if (!lesson.learned) process.exitCode = 1;
say(lesson.said);
const { ask, passed } = await sorted(jobs, standing.filter((c) => !watching.some((w) => w.repo === c.repo && w.undo === c.number))).finally(answers.save);
const news: string[] = [];
await mergeUnreviewed(jobs, passed, watching, news).finally(async () => {
  say(news.splice(0));
  await saveWatched(store, watching);
});
const nearlyReady = cards.some((c) => c.audience === 'evening' && c.state === 'waiting');
await evening({ ...jobs, nearlyReady, undone, stillReading: ask.length > 0 && !verdicts }, passed, watching, news).catch((error: unknown) => {
  process.exitCode = 1;
  news.push(`The request failed: ${String(error)}`);
});
say(news);
await saveWatched(store, watching);

if (verdicts === undefined || verdicts === '') {
  if (output) appendFileSync(output, `ask=${JSON.stringify(ask)}\n`);
  say(await autofix({ api, store, token: githubToken }, cards));
  say([await track(api, store, cards)]);
  const found = await readNumbers(store);
  if (found) say([await publish(api, found).catch((error: unknown) => `Numbers page not updated: ${String(error)}`)]);
  say([await cleanBranches(api, store)]);
  say([await cleanDescriptions(jobs.agent)]);
}
