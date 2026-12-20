# Review feed (review.cashil.dev)

A private, phone-first feed of the open PRs in every CasHil repo the GitHub token
can see (one search, `is:pr is:open archived:false user:CasHil`): one full-screen card per PR with
its summary and, for cashil.dev, the criteria clips from `proof/`. PRs in other
repos have no clips yet, so their card shows the summary and a link, and is ready
once GitHub says the checks are green. Swipe right to merge,
left to send it back with a reason. Only Casper can open it.

- **Merge** (swipe right or the button) waits 4 seconds for Undo, then merges the
  commit the card showed and deletes the branch. The server refuses unless GitHub
  says the PR is clean (required checks green) and every criterion held. GitHub
  doesn't let you approve your own PR, so merging is the approval.
- **Send back** (swipe left) posts the reason as a PR comment, quoted under
  "Sent back from review". On cashil.dev that comment starts
  `.github/workflows/send-back.yml`: Claude fixes the PR, pushes as Casper, and the
  new commit's proof brings the PR back to the feed.
- Ready PRs come first, then PRs still running checks, then failing ones. Drafts
  are left out.

## Parts

| Part | Does |
| --- | --- |
| `public/` | The feed: plain HTML, CSS and one module, no build. |
| `functions/_middleware.js` | Refuses every request without a valid Cloudflare Access token for an address in `REVIEWER_EMAILS` (`lib/access.js` checks the signature, audience, issuer and expiry), and cross-site POSTs. |
| `functions/api/prs.js` | The open PRs (repo and number) from one GitHub search (`lib/feed.js`). The app then asks for each card separately, because a Pages Function on the free plan may make at most 50 GitHub calls per request and a full feed needs about five per PR. |
| `functions/api/prs/[number].js` | `GET ?repo=` gives one card: the PR, its proof `results.json`, preview crops and CI state, where a failed job counts only while the latest run of that workflow on the commit has not passed it. `POST {action: "merge", repo, sha}` or `{action: "sendback", repo, reason}`; any repo outside the two is refused. |
| `functions/api/push.js`, `public/sw.js` | The phone's push subscription, stored in Workers KV (`cashil-review-push`); the service worker shows "Ready to review" with the PR's title. |
| `notify.mjs`, `.github/workflows/review-notify.yml` | After every CI run and every 15 minutes: one push per PR commit that turned ready (`lib/push.js`, VAPID signed, no payload). Phones that unsubscribed are dropped. |
| `setup.mjs` | Idempotent Cloudflare setup: the `cashil-review` Pages project, the `review.cashil.dev` domain and DNS record, the Access app (email code login, only `REVIEWER_EMAILS`), and the KV namespace with the VAPID keys, bound as `PUSH` by writing its id into `wrangler.json` just before the deploy (a Pages project with a `wrangler.json` ignores bindings set on the project). Prints the Access audience tag. |
| `.github/workflows/review-site.yml` | Runs `setup.mjs`, sets the Pages secrets and deploys, on every push to `main` that touches `review/`, or by hand. |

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

`node --test review/tests.mjs` (part of `pnpm run check`).
