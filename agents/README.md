# Agent runs

Every 6 hours `.github/workflows/agent-runs.yml` runs one quality pass in one of Casper's repos: first Gemini (`gemini -p`, at most once a day, on the $10 monthly Google Cloud credit of Google AI Pro), then Claude Sonnet 5.5 (`claude -p`, on the $100 monthly Anthropic API credit of Claude Max). It follows the daily quality procedure in the home repo (`docs/daily-quality.md`): at most one small PR, or nothing.

The runs bill API credits, not the Claude or Google AI plans. This repo is public, so its Actions minutes cost nothing.

## How a run picks its work and budget

- **Budget:** per agent, the credit left this cycle split over the runs left in it, at most $15 per Claude run ($5 per repo, refill 26th 17:48 UTC) and $1 per Gemini run (`AGENTS` in `agents/run.ts`, `agents/pacer.ts`). Money a cheap run doesn't use goes to later runs, so the credit is used up near the end of the cycle and not before. `--max-budget-usd` stops a Claude run at its share. Gemini has no such flag, so a Gemini run stops after 40 turns and its cost is counted from the token counts at Google's prices (`agents/gemini.ts`); a model missing from that table is counted at a deliberately high price. Default model `gemini-3.5-flash-lite` (3.8 and 3.6 Flash kept answering 503 "high demand"), or the `GEMINI_MODEL` variable.
- **Repo:** the one tried longest ago, skipping a repo with an open `quality/` PR or a run in the last day. The list is the `AGENT_REPOS` variable, or the default in `agents/run.ts`.
- **Ledger:** what each run cost, kept in the Actions cache. When the API says the credit is used up, runs stop costing anything; the first run that works again starts the next cycle.
- **Logs:** only the repo, the cost and PR links, because runs read private repos.

## Evals

`.github/workflows/agent-eval.yml`, run by hand, replays the cases in the home repo (`tooling/evals/`) on the same Anthropic credit. It gets at most a quarter of the credit left (`agents/eval.ts`), and its cost goes into the same ledger, so the quality runs after it get a slightly smaller share and none is skipped. The log here shows case ids, scores and cost. The full report goes to the `eval/results` branch in the private home repo, one folder per run.

## Lesson check

`.github/workflows/lesson-check.yml`, run by hand, reads the informatica lessons for mistakes on the same credit, up to the amount you give it. The script, its two passes and its budget rule are in CasHil/informatica (`feitencheck/LESCHECK.md`), and the findings go to the `lescheck/results` branch there. Its cost goes into the same ledger, listed as an eval.

## Setup, once

1. claude.ai, Settings, Billing, API credits: link a Console organization.
2. In that organization, create an API key: <https://platform.claude.com/settings/keys>.
3. Add it here as the repo secret `ANTHROPIC_API_KEY`: <https://github.com/CasHil/cashil.dev/settings/secrets/actions/new>.

For Gemini:

1. Turn on the AI Pro developer benefits: <https://developers.google.com/program>.
2. In AI Studio (<https://aistudio.google.com>), redeem the credits, set up billing and prepay $5, with auto-reload off. The monthly credits are spent before the prepaid balance.
3. Create a key at <https://aistudio.google.com/apikey> and add it as the repo secret `GEMINI_API_KEY`.

`AGENT_GITHUB_TOKEN` (pulls/README.md, GitHub keys) gives the runs push and PR access. Optional variable `CREDIT_CYCLE_START` (an ISO date of a credit deposit) sets the cycle from the first run; without it, the first run starts the cycle.

To see what the next run would do without spending anything: run the workflow by hand with "dry run" on.
