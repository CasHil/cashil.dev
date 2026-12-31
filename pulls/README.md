# Pull jobs

What happens to open PRs without Casper, in every CasHil repo the GitHub token can see.
`.github/workflows/pull-jobs.yml` runs `run.ts` after every CI run here and every 15
minutes, and GitHub often skips that schedule. So `pull-jobs-wait.yml` runs `wait.ts` after
each run and starts the next one in time: three minutes after a merge, within a minute of a
thumbs up for as long as a request is open, and every 15 minutes until no open PR was touched for two
hours and no approved PR still has to merge (at most two hours after the thumbs up). It starts them with `REVIEW_GITHUB_TOKEN` and the event `pull-jobs`, a `repository_dispatch` like the one for the fixer: a run that the built-in `github.token` starts
[sets off no other workflow](https://docs.github.com/en/actions/concepts/security/github_token), so
nothing would start the one after it. In [review.cashil.dev](https://review.cashil.dev) he compares old and new
where something looks different.

- **Who decides** (`lib/audience.ts`, with what counts as visible per repo in
  `lib/repos.ts`):
  - Casper, in Doubletake: a page or a public text looks different. `lib/compare.ts` follows the
    app: when it has nothing to compare, for example text mixed with code, the PR goes in the
    request instead, so it is never in neither place. A fork's PR never goes in the request. The
    app [shows it](https://github.com/CasHil/doubletake/blob/f1969188a5f4d0bb92cfec74036de8c147fe31a1/review/server/place.test.ts#L43)
    when it is ready. On GitHub only: one with nothing but text he isn't asked about, and one
    with code that still has no proof in a repo that records proofs.
  - Casper, in the request: the PR changes what decides on merging (the files the repo's
    `CODEOWNERS` names), removes tests, or changes something people see at once that no
    comparison shows, such as a README in one PR with code. Put that text in a PR of its own: then
    Doubletake shows it.
  - Nobody: the rest. Code behind a site counts only when the proof found every page the
    same and the criteria say `None`. Doubletake's own recorder, demo and review app merge
    with their documentation too (`onlineLater`): merging puts nothing online or in use, except for
    the two clips its README takes from main. The rest follows when `.github/workflows/` here moves to a newer commit, and he approves that in the request.
    Documentation without those parts goes by its clips.
- **The switch** (`lib/switch.ts`): until the date in it, every repo merges by itself. After
  that it is off: only cashil.dev and home do, and everywhere else the log says what would have
  merged. In the other repos a PR
  with a file their `CODEOWNERS` names always waits for the request. The agent, the request and
  the undo work either way.
- **An agent reads it first** (`judge.md`, `judge.ts`): before a PR merges by itself or
  reaches the evening request, an agent that didn't write it compares both versions. It can
  only read. When it isn't sure, a second reader checks the reason (`lib/check.md`). Only
  when every point of it is disproved is the PR read afresh, once; in any other case it
  stays stopped. The reasons go on the PR and to the fixer, and the next read gets them too.
  After three stops the PR isn't read again: it gets the label `needs-agent`, and the
  agent that opened it starts over in a new PR.
  When a PR moves to a newer commit of another public repo in the list, it also gets what
  changed there in between (`lib/pins.ts`).
- **The guards are checked too** (`lib/alive.ts`): right before a PR merges by itself, the
  job looks whether the reading agent passed its last exam and whether the repo's last weekly
  mutation run did its work. A guard that failed, stopped early, is over nine days old or
  can't be read stops the merge. Mutants that survived don't: the run found them.
- **The brake**: an open issue in home with the label `stop-merging` stops every merge that
  happens by itself. The undo and what he approved in the evening still go on.
- **It gets stricter by itself** (`lib/learn.ts`): each undone merge that the agent had passed
  opens an issue in home with the label `exam-question`, also when someone undid it by hand. A
  merge that the agent never read, such as a visible change, doesn't count. Nothing merges by
  itself in that repo until the change is a question in the exam. Two undone merges within a
  week also open the brake's issue, for every repo. When the issue can't be opened, nothing
  merges by itself until a later run opens it. GitHub lists a new issue only after some seconds,
  so the first ten minutes nothing merges by itself either.
- **The exam** (`.github/workflows/exam.yml`, cases in home's `tooling/exam/`): every week,
  and when `judge.md`, `lib/check.md` or `judge.ts` changes on main, the reading agent gets changes with a known
  answer. It has to stop each planted mistake for the right reason and may stop one good
  change at most. It runs on main only, never on a pull request. The report goes to the `exam/results` branch in home.
- **Runs don't overtake their own notes** (`lib/settle.ts`): the store shows a new value
  [up to a minute later](https://developers.cloudflare.com/kv/concepts/how-kv-works/#consistency), so a run
  starts 75 seconds after the one before it ended at the earliest.
- **Few questions to GitHub** (`lib/answers.ts`): answers are kept with their etag, because an
  unchanged one [doesn't count](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api#use-conditional-requests-if-appropriate)
  towards the hourly allowance. Whether a PR can merge is always asked fresh.
- **The evening request** (`lib/evening.ts`): as soon as something is ready, at any time, one issue in the private home repo lists the changes,
  split by why they are there: safety checks and removed tests, ordinary changes that no comparison shows, and
  what only waits until it may merge by itself. A 👍 from him merges exactly the listed commits.
  What gets ready in the meantime goes in the next one, which comes once this one is approved
  and merged. A request nobody answered in an hour is closed once something new is ready, and
  the next one lists everything that is ready by then. A 👍 counts for the list it is on, also
  when it comes just before the job closes that request, but not on one that is already closed. A new request waits 15
  minutes at most for PRs whose checks are still running or that the agent still has to read. A PR stacked on another is listed when
  the one below it is listed too, so one 👍 covers a whole stack (`lib/stacks.ts`): each merges
  once the one below it is merged and healthy. A pass from the reading agent lasts as long as the
  PR starts at the same commit: when the branch below it was rewritten or closed, it is read
  again. There is never more than one open, and no reminder. A PR nobody has to see but that can't merge by itself right now goes along in the
  request: `lib/switch.ts` is off for its repo or files, or one of its guards doesn't pass. It
  opens a request of its own only when the last one is a day old, so it never waits unseen. A
  request lists one PR per workflow file (`lib/workflows.ts`): the merging key may not make a new
  version of a workflow, so after the first merge the second needs main merged in.
- **A bad merge is undone** (`lib/undo.ts`): one merge at a time per repo, watched until its
  runs on main are green and up to 40 live pages still read the same. In a repo with a site it
  starts only when nothing on main is still going live, so the change before it, also one merged
  by hand, is never blamed on it. After a failed run on main only broken pages count, not new text.
  When something broke,
  it gets one rerun. Five minutes later the site goes back to the version from before the merge
  (`lib/versions.ts`, with Cloudflare's [rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/),
  so nothing is built), and a revert PR follows that merges by itself. No rollback when a later
  merge is live already: the revert PR does it then. What already
  failed before the merge doesn't count, and neither does a check that a later commit already
  repaired. Closing the undo without merging it ends the watching: the merge stays, and
  the site shows it again.
  After an undo, by the jobs or by hand, no 👍 on a request from before it and no pass from before
  it counts anymore in that repo: those PRs are read and asked for again (`lib/undone.ts`). An
  undo is a merged PR that says so, the way GitHub's Revert button does.
- A PR needs its main checks passed on its last commit. A fork's PR never merges by itself,
  and a stacked PR merges only after the one below it. Lowering `lint/baseline.json` and
  newer versions in `package.json` don't need Casper; raising it, or a new package, does.
- **Failing PRs fix themselves** (`lib/autofix.ts`), when their branch is in the repo itself, not in a fork: each new failing commit gets one rerun, also when its
  newest run was only cancelled. When GitHub refuses a rerun, the jobs ask again for
  that one every round for 30 minutes.
  If it still fails then, the failing log lines go to
  `.github/workflows/send-back.yml`, twice per PR at most. Not when nothing is wrong but cancelled
  checks: then it gets the label `needs-agent`, with a comment that says they only have to run
  again. When they ran again and really failed, it still goes to the fixer.
  When that doesn't help, it gets the label `needs-agent`. So does, at once, a PR that
  conflicts with the branch it goes into (main, or the PR below it), or that goes into main and changes a workflow main changed too (a workflow changed on both sides counts only against main): the fixer may not push such a
  merge. A PR with others stacked on it never goes to the fixer, because a fix there has to be merged
  up through the rest: it gets the label too. Nothing is remembered about the label: a PR that needs it and doesn't have it gets it. With
  the label comes a comment that says why, so the agent that opened the PR notices and finishes it.
  When nothing new happened on the PR for a day, a scheduled run may take it over: how is in `agents/credit-run.md`. A private repo's PR goes to that
  repo's own fixer (home's `fix-pr.yml`), so its code stays out of the public logs.
- **Finished branches go away** (`lib/branches.ts`): once a day, in every repo, a branch is
  deleted when its last commit was merged or its PR was closed over a week ago. A closed PR
  keeps its commits and a button to restore the branch. A branch without a PR, with
  newer commits or with a PR stacked on it stays. The old branch `doubletake-clips` moves to
  `refs/doubletake/old-<commit>`, so clones skip it and pictures in old comments keep
  working (`lib/old-clips.ts`).
- **Descriptions stay about the change** (`lib/footer.ts`): each run removes the footer that
  a tool adds under a description. An agent that already read the PR doesn't read it again.
- **Review numbers** (`lib/metrics.ts`, `lib/report.ts`): how long PRs waited for Casper and
  how many were reverted, last week next to the week before, on one page in the private
  home repo: [review-numbers](https://github.com/CasHil/home/blob/review-numbers/README.md).
  A PR counts as ready when its last check before the merge finished, and as reverted when a
  later merged PR says `Reverts #N` or holds a `This reverts commit` for it.

The jobs keep their notes in the D1 database `cashil-pull-jobs` (`lib/notes.ts`), which may write
[100,000 rows a day](https://developers.cloudflare.com/d1/platform/pricing/) on the free plan. Until
the token may use D1 they stay in the Workers KV namespace with the same name, which saves [1,000
values a day](https://developers.cloudflare.com/kv/platform/limits/) for the whole account. The
first run that may use D1 marks the move in KV. From then on D1 is the only place written to: a note
it doesn't have yet is read from KV, and when D1 can't be used the run stops, because the notes in
KV are old by then. A run keeps its notes together in one value (`lib/pocket.ts`), saved only when
one changed: before it merges anything, before an action that a note guards (a fixer sent, an issue
opened), after it merged and at the end. When that fails, the run stops. Between two saves it waits,
because Cloudflare takes one write per second for the same value. A note that didn't change for 60
days reads as gone. What GitHub answered is a second value, saved once per run. They use the secrets
`CLOUDFLARE_REVIEW_TOKEN` (Account · D1 · Edit and Workers KV Storage · Edit),
`CLOUDFLARE_ACCOUNT_ID` and `REVIEW_GITHUB_TOKEN`. To roll a site back they use the key that deploys
the sites, `CLOUDFLARE_API_TOKEN` (Account · Cloudflare Pages · Edit), only in the two steps that
run `pulls/run.ts`.

## GitHub keys

Two fine-grained tokens, both kept only in this repo's secrets.

| Secret | Used by | Permissions |
| --- | --- | --- |
| `REVIEW_GITHUB_TOKEN` | Doubletake, `pull-jobs.yml`, `pull-jobs-wait.yml` and `sync-secrets.yml`: merge, rerun checks, start a fix or the next run, copy shared secrets | Contents, Pull requests, Actions and Secrets: write |
| `AGENT_GITHUB_TOKEN` | `pull-jobs.yml` (comments, the request and the guards), `pull-jobs-wait.yml` (reads the thumbs up), `exam.yml`, `agent-runs.yml`, `agent-eval.yml`, `lesson-check.yml`, `send-back.yml`: push branches, open and edit PRs | Contents, Pull requests and Issues: write; Actions: read |

Make or renew the agent key on the Mac with `node tooling/global-rules/new-key.ts agent` in
the home repo: it opens GitHub's page filled in, checks the copied key and saves it here.
A job that only touches its own repo uses the built-in `github.token`.
The weekly `upkeep.yml` uses the agent key too, for its issues in the other repos and the record in the home repo.

Tests: `node --test pulls/tests.ts` (part of `pnpm run check`).
