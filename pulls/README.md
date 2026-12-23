# Pull jobs

What happens to open PRs without Casper, in every CasHil repo the GitHub token can see.
`.github/workflows/pull-jobs.yml` runs `run.ts` after every CI run here and every 15
minutes. He reviews the rest in [doubletake.cashil.dev](https://doubletake.cashil.dev).

- **No review needed** (`lib/audience.ts`): a ready PR that changes nothing visitors get
  merges by itself, once the main checks ran on its last commit and passed. That is any PR
  in cashil.dev or home that touches only internal files, plus cashil.dev site code whose
  proof changed no page and whose criteria say `None`. A PR waits for Casper when it
  touches a door (the checks and their config, or code that runs with a key: this folder's
  code, `agents/`), removes tests, comes from a fork, changes the built site's files or a
  project under home's `tooling/projects/`, or lives in any other repo, with one exception:
  the next point. cashil.dev's doors are in `scripts/doors.ts`, home's in its own
  `tooling/scripts/doors.json`. In `package.json` only newer version numbers are fine. Lowering `lint/baseline.json` is
  fine; raising it is not. A stacked PR waits until the one below it is merged.
- **Added tests in blog, informatica and olaf-rs** (`lib/added-tests.ts`): a PR from a
  `quality/` branch merges by itself when all it does is add tests: a new test file, or new
  tests at the end of one (in olaf-rs also at the end of a source file's `mod tests`).
  Imports may be added anywhere. Nothing that was there may change, move or go. On the two
  sites the proof must also show every page the same, with `None` as criteria. A PR that
  GitHub wants Casper's review on keeps waiting for it.
- **Failing PRs fix themselves** (`lib/autofix.ts`): each new failing commit gets one rerun.
  If it still fails 30 minutes later, the failing log lines go to
  `.github/workflows/send-back.yml`, twice per PR at most. A private repo's PR goes to that
  repo's own fixer (home's `fix-pr.yml`), so its code stays out of the public logs.
- **Finished branches go away** (`lib/branches.ts`): once a day, in every repo, a branch is
  deleted when its last commit was merged or its PR was closed over a week ago. A closed PR
  keeps its commits and a button to restore the branch. A branch without a PR, with
  newer commits or with a PR stacked on it stays.
- **Review numbers** (`lib/metrics.ts`, `lib/report.ts`): how long PRs waited for Casper and
  how many were reverted, last week next to the week before, on one page in the private
  home repo: [review-numbers](https://github.com/CasHil/home/blob/review-numbers/README.md).
  A PR counts as ready when its last check before the merge finished, and as reverted when a
  later merged PR says `Reverts #N` or holds a `This reverts commit` for it.

The jobs keep their notes in the Workers KV namespace `cashil-pull-jobs`. They use the
secrets `CLOUDFLARE_REVIEW_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `REVIEW_GITHUB_TOKEN`.

## GitHub keys

Two fine-grained tokens, both kept only in this repo's secrets.

| Secret | Used by | Permissions |
| --- | --- | --- |
| `REVIEW_GITHUB_TOKEN` | Doubletake, `pull-jobs.yml` and `sync-secrets.yml`: merge, rerun checks, start a fix, copy shared secrets | Contents, Pull requests, Actions and Secrets: write |
| `AGENT_GITHUB_TOKEN` | `agent-runs.yml`, `agent-eval.yml`, `lesson-check.yml`, `send-back.yml`: push branches, open and edit PRs | Contents, Pull requests and Issues: write; Actions: read |

Make or renew the agent key on the Mac with `node tooling/global-rules/new-key.ts agent` in
the home repo: it opens GitHub's page filled in, checks the copied key and saves it here.
A job that only touches its own repo uses the built-in `github.token`.

Tests: `node --test pulls/tests.ts` (part of `pnpm run check`).
