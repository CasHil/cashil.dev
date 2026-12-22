# Review feed (review.cashil.dev)

A private, phone-first feed of the open PRs in every CasHil repo the GitHub token
can see (one search, `is:pr is:open archived:false user:CasHil`): one full-screen card per PR with
its summary and the criteria clips: from Doubletake for cashil.dev, from `proof/` for
the blog and informatica. PRs in other repos have no clips, so their card shows the
summary and a link, and is ready once GitHub says the checks are green. Swipe right to merge,
left to send it back with a reason. Only Casper can open it.

- **Merge** (swipe right or the button) waits 4 seconds for Undo, then merges the
  commit the card showed and deletes the branch. The server refuses unless GitHub
  says the PR is clean (required checks green) and every criterion held. GitHub
  doesn't let you approve your own PR, so merging is the approval.
- **Stacks** show bottom first. A PR stacked on another branch says **Approve**
  instead of Merge: approving stores the commit you saw in Workers KV
  (`approved:<repo>#<number>`) and drops the card. Merging the PR below moves the
  PRs on its branch onto main before deleting it, then merges the approved ones,
  up the stack. An approval only counts for that commit: a new push brings the
  card back. One not ready within ten seconds merges on the next notify run.
- **Send back** (swipe left) never puts the reason on a public PR. It goes to
  `.github/workflows/send-back.yml` as a repository dispatch, masked in the logs:
  Claude fixes the PR, pushes as Casper, and the new commit's proof brings the PR
  back to the feed. A private repo gets a "Sent back from review" comment instead,
  which only Casper can read.
- **Failing PRs fix themselves** (`lib/autofix.ts`, every notify run). For each new
  failing commit the failed jobs are rerun once (flaky runners, mirrors). If it still
  fails 30 minutes later, the failing log lines go to the send-back fixer as the
  reason. After two fixer rounds on a PR it gives up and the card shows as failing.
  While a fix is under way the card stays out of the feed. A private repo's PR goes to
  that repo's own fixer instead (a `fix-pr` dispatch, home's `.github/workflows/fix-pr.yml`),
  so its code stays out of this public repo's logs.
- Ready PRs come first, then PRs still running checks, then failing ones. Drafts
  are left out.
- **No review needed** (`lib/audience.ts`): a PR that changes nothing visitors get
  merges by itself once it is ready, and never shows in the feed. That is any PR in
  cashil.dev or home that touches only internal files (this review app, tooling,
  tests, notes), plus cashil.dev site code whose proof changed no view and whose
  criteria say `None`. The page bar and the stylesheet are the exception, because no
  listed page has the phone menu open. Lowering `lint/baseline.json` is fine; raising or adding a
  finding is not. A PR waits for Casper when it touches any other door (the checks, or
  `lib/audience.ts` itself), the built site's files (`public/`, `index.html`,
  `functions/`, Vite config), a project under home's `tooling/projects/`, or lives in
  any other repo (blog, informatica, profile, olaf-rs).
- **Review speed** is the last card, and shows under "All clear": the last 7 days next
  to the week before. A PR counts as ready when its last check before the merge
  finished, so the wait is from there to the merge. PRs that needed Casper are kept
  apart from the ones that merged without him: the audience of the open card, or the
  file rule for a PR that merged before it was seen. A PR counts as reverted when a
  later merged PR says `Reverts #N` or holds a `This reverts commit` for it; a fix-up
  PR does not count.

## Parts

| Part | Does |
| --- | --- |
| `site/` | The feed: plain HTML and CSS, plus TypeScript that `build.ts` bundles into `public/` (`app.js`, and `sw.js` from `site/worker/`). |
| `functions/_middleware.ts` | Refuses every request without a valid Cloudflare Access token for an address in `REVIEWER_EMAILS` (`lib/access.ts` checks the signature, audience, issuer and expiry), and cross-site POSTs. |
| `functions/api/prs.ts` | The open PRs (repo and number) from one GitHub search (`lib/feed.ts`). The app then asks for each card separately, because a Pages Function on the free plan may make at most 50 GitHub calls per request and a full feed needs about five per PR. |
| `functions/api/prs/[number].ts` | `GET ?repo=` gives one card: the PR, its proof `results.json`, preview crops and CI state, where a failed job counts only while the latest run of that workflow on the commit has not passed it. A PR stacked on another branch can be approved but not merged. `POST {action: "merge", repo, sha}` or `{action: "sendback", repo, reason}`; any repo outside the two is refused. |
| `lib/metrics.ts`, `functions/api/numbers.ts` | Review speed and reverts. Every notify run measures the newly merged PRs and keeps two weeks of them in Workers KV (`metrics`); the route only reads that. |
| `functions/api/push.ts`, `site/worker/sw.ts` | The phone's push subscription, stored in Workers KV (`cashil-review-push`); the service worker shows "Ready to review" with the PR's title. |
| `notify.ts`, `.github/workflows/review-notify.yml` | After every CI run and every 15 minutes: merges the ready PRs that need no review, then one push per PR commit that turned ready (`lib/push.ts`, VAPID signed, no payload), then updates the review speed numbers. Phones that unsubscribed are dropped. |
| `setup.ts` | Idempotent Cloudflare setup: the `cashil-review` Pages project, the `review.cashil.dev` domain and DNS record, the Access app (email code login, only `REVIEWER_EMAILS`), and the KV namespace with the VAPID keys, bound as `PUSH` by writing its id into `wrangler.json` just before the deploy (a Pages project with a `wrangler.json` ignores bindings set on the project). Prints the Access audience tag. |
| `.github/workflows/review-site.yml` | Runs `setup.ts`, sets the Pages secrets, builds and deploys, on every push to `main` that touches `review/`, or by hand. |

## One-time setup (laptop)

1. Zero Trust on: [one.dash.cloudflare.com](https://one.dash.cloudflare.com/), team
   name `steep-block-e89f`, Free plan. If you pick another name, change `ACCESS_TEAM` in
   the workflow.
2. A Cloudflare API token with Account · Cloudflare Pages · Edit, Account ·
   Access: Apps and Policies · Edit, Account · Workers KV Storage · Edit and Zone · DNS · Edit on cashil.dev:
   `gh secret set CLOUDFLARE_REVIEW_TOKEN -R CasHil/cashil.dev`.
3. A fine-grained GitHub token for all of CasHil's repositories, with Pull
   requests and Contents read and write, and Actions read (so a PR whose CI
   failed shows as failing, not as waiting): `gh secret set REVIEW_GITHUB_TOKEN -R CasHil/cashil.dev`.

Optional: who may log in, comma-separated, as a repo secret so no private address
lands in this public repo (Settings, then Secrets and variables, then Actions, secret
`REVIEWER_EMAILS`). Without it, only `hello@cashil.dev`.

Then run the **Review site** workflow (or merge a change to `review/`). Log in
with an allowed address; Access mails a code there.

## Tests

`node --test review/tests.ts` (part of `pnpm run check`).
