# Pull jobs

What happens to open PRs without Casper, in every CasHil repo the GitHub token can see.
`.github/workflows/pull-jobs.yml` runs `run.ts` after every CI run here and every 15
minutes. He reviews the rest in [doubletake.cashil.dev](https://doubletake.cashil.dev).

- **No review needed** (`lib/audience.ts`): a ready PR that changes nothing visitors get
  merges by itself. That is any PR in cashil.dev or home that touches only internal files,
  plus cashil.dev site code whose proof changed no page and whose criteria say `None`. A PR
  waits for Casper when it touches a door (the checks, or `lib/audience.ts` itself), the
  built site's files, a project under home's `tooling/projects/`, or lives in any other
  repo. Lowering `lint/baseline.json` is fine; raising it is not. A stacked PR waits until
  the one below it is merged.
- **Failing PRs fix themselves** (`lib/autofix.ts`): each new failing commit gets one rerun.
  If it still fails 30 minutes later, the failing log lines go to
  `.github/workflows/send-back.yml`, twice per PR at most. A private repo's PR goes to that
  repo's own fixer (home's `fix-pr.yml`), so its code stays out of the public logs.
- **Review numbers** (`lib/metrics.ts`, `lib/report.ts`): how long PRs waited for Casper and
  how many were reverted, last week next to the week before, on one page in the private
  home repo: [review-numbers](https://github.com/CasHil/home/blob/review-numbers/README.md).
  A PR counts as ready when its last check before the merge finished, and as reverted when a
  later merged PR says `Reverts #N` or holds a `This reverts commit` for it.

The jobs keep their notes in the Workers KV namespace `cashil-pull-jobs`. They use the
secrets `CLOUDFLARE_REVIEW_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `REVIEW_GITHUB_TOKEN`.

## GitHub keys

One key per kind of work, all fine-grained tokens kept in this repo's secrets. "The six
repos" are cashil.dev, home, blog, informatica, olaf-rs and doubletake.

| Secret | Used by | Repositories | Permissions |
| --- | --- | --- | --- |
| `REVIEW_GITHUB_TOKEN` | Doubletake, `pull-jobs.yml`: merge, rerun checks, start a fix | the six repos | Contents, Pull requests and Actions: write |
| `AGENT_GITHUB_TOKEN` ([new](https://github.com/settings/personal-access-tokens/new?name=Agent+runs&expires_in=366&contents=write&pull_requests=write&issues=write&actions=read)) | `agent-runs.yml`, `agent-eval.yml`, `lesson-check.yml`, `send-back.yml`: push branches, open and edit PRs | the six repos | Contents, Pull requests and Issues: write; Actions: read |
| `SYNC_GITHUB_TOKEN` ([new](https://github.com/settings/personal-access-tokens/new?name=Sync+secrets&expires_in=366&secrets=write&contents=read)) | `sync-secrets.yml`: read which secrets the workflows use, and set them | all | Secrets: write; Contents: read |

A job that only touches its own repo uses the built-in `github.token`.

Tests: `node --test pulls/tests.ts` (part of `pnpm run check`).
