import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { rememberedAnswers } from './lib/answers.ts';
import { autofix } from './lib/autofix.ts';
import { cleanBranches } from './lib/branches.ts';
import { evening, moreToCome } from './lib/evening.ts';
import { feed, github } from './lib/feed.ts';
import { cleanDescriptions } from './lib/footer.ts';
import { reverter } from './lib/git.ts';
import { readNumbers, track, undoneLately } from './lib/metrics.ts';
import { learn } from './lib/learn.ts';
import { openNotes } from './lib/notes.ts';
import { pocketIn } from './lib/pocket.ts';
import { publish } from './lib/report.ts';
import { untilSettled } from './lib/settle.ts';
import { mergesWidely } from './lib/switch.ts';
import { lookAfter, saveWatched } from './lib/undo.ts';
import { mergeUnreviewed, remember, sorted } from './lib/unreviewed.ts';
import { versionsAt } from './lib/versions.ts';

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_PAGES_TOKEN: pagesToken, REVIEW_GITHUB_TOKEN: githubToken = '', AGENT_GITHUB_TOKEN: agentToken, GITHUB_OUTPUT: output, VERDICTS: verdicts, GITHUB_RUN_ID: thisRun } = process.env;
await sleep(await untilSettled(github(agentToken), Date.now(), thisRun));
const remote = await openNotes({ account, token });
const store = await pocketIn(remote, Date.now());
const answers = await rememberedAnswers(remote);
const api = github(githubToken, answers.fetcher);
const say = (lines: string[]): void => { for (const line of lines) console.log(line); };

async function rememberVerdicts(folder: string): Promise<void> {
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.json'));
  for (const file of files) await remember(store, readFileSync(join(folder, file), 'utf8'));
}

async function round(): Promise<void> {
  const cards = await feed(api);
  const now = Date.now();
  const jobs = { api, agent: github(agentToken), store, fetcher: fetch, versions: versionsAt({ account, token: pagesToken }), now, widely: mergesWidely(now), open: cards };
  const { watching, undone, said } = await lookAfter({ ...jobs, revert: reverter(githubToken) });
  await saveWatched(store, watching);
  say(said);
  const lesson = await learn(jobs, [...undone, ...await undoneLately(store, jobs.now)]);
  if (!lesson.learned) process.exitCode = 1;
  say(lesson.said);
  const { ask, passed } = await sorted({ ...jobs, undone }, cards.filter((c) => !watching.some((w) => w.repo === c.repo && w.undo === c.number))).finally(verdicts ? undefined : answers.save);
  await store.save();
  const news: string[] = [];
  await mergeUnreviewed(jobs, passed, watching, news).finally(async () => {
    say(news.splice(0));
    await saveWatched(store, watching);
    await store.save();
  });
  const nearlyReady = moreToCome(ask, cards);
  await evening({ ...jobs, nearlyReady, undone, stillReading: ask.length > 0 && !verdicts }, passed, watching, news).catch((error: unknown) => {
    process.exitCode = 1;
    news.push(`The request failed: ${String(error)}`);
  });
  say(news);
  await saveWatched(store, watching);
  await store.save();

  if (verdicts === undefined || verdicts === '') {
    if (output) appendFileSync(output, `ask=${JSON.stringify(ask)}\n`);
    say(await autofix({ api, agent: jobs.agent, store, token: githubToken }, cards));
    say([await track(api, store, cards)]);
    const found = await readNumbers(store);
    if (found) say([await publish(api, found).catch((error: unknown) => `Numbers page not updated: ${String(error)}`)]);
    say([await cleanBranches(api, store)]);
    say([await cleanDescriptions(jobs.agent)]);
  }
}

if (verdicts) await rememberVerdicts(verdicts);
await round().finally(store.save);
