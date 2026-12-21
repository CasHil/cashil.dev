# Agent runs

Every 6 hours `.github/workflows/agent-runs.yml` runs one quality pass with Claude Sonnet 5.5 (`claude -p` with an API key) in one of Casper's repos. It follows the daily quality procedure in the home repo (`docs/daily-quality.md`): at most one small PR, or nothing.

The runs bill the monthly API credit of a Console organization, not the Claude plan. This repo is public, so its Actions minutes cost nothing.

## How a run picks its work and budget

- **Budget:** the credit left this cycle split over the runs left in it, at most $5 per run (`agents/pacer.ts`). Money a cheap run doesn't use goes to later runs, so the credit is used up near the end of the cycle and not before. `--max-budget-usd` stops a run at its share.
- **Repo:** the one tried longest ago, skipping a repo with an open `quality/` PR or a run in the last day. The list is the `AGENT_REPOS` variable, or the default in `agents/run.ts`.
- **Ledger:** what each run cost, kept in the Actions cache. When the API says the credit is used up, runs stop costing anything; the first run that works again starts the next cycle.
- **Logs:** only the repo, the cost and PR links, because runs read private repos.

## Setup, once

1. claude.ai, Settings, Billing, API credits: link a Console organization.
2. In that organization, create an API key: <https://platform.claude.com/settings/keys>.
3. Add it here as the repo secret `ANTHROPIC_API_KEY`: <https://github.com/CasHil/cashil.dev/settings/secrets/actions/new>.

`REVIEW_GITHUB_TOKEN` (review/README.md) gives the runs push and PR access. Optional variable `CREDIT_CYCLE_START` (an ISO date of a credit deposit) sets the cycle from the first run; without it, the first run starts the cycle.

To see what the next run would do without spending anything: run the workflow by hand with "dry run" on.
