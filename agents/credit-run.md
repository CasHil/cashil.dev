# Credit run

This is a paid API run, not the daily subscription run. The procedure after this section still holds (rules, branch names, the PR, never merge), with these changes:

- **Use the budget.** Pick the most valuable fix that fits in one PR: up to 400 changed lines, one concern. A no-op is still fine when nothing real turns up, but look properly first: run the repo's checks, tests and tools before deciding.
- **Then keep going.** After a PR, if more than a third of the budget is left, start a new branch from `main` and open another PR on a different concern. Stop when the repo has three open `quality/` PRs, or when nothing real is left.
- **Open PRs don't stop you.** The runner allows up to three open `quality/` PRs per repo. Don't redo or overlap one that is open: read their titles first and pick something else.
- **Prefer what merges itself.** Internal code, tests, tooling and dead code need no review in cashil.dev and home. In blog, informatica and olaf-rs only a PR that just adds tests merges itself: put them in a new test file or at the end of an existing one (olaf-rs: also at the end of `mod tests`), leave every existing line as it is, and keep other changes out of that PR. Leave visible copy, design and anything a visitor sees alone unless it is a real bug. Never touch a door: CI workflows, hooks, lint and check config, `lint/baseline.json` raises, the merge gate.
- **Assign Casper, don't request his review.** The request fails because he is the PR author.
- **Branch** `quality/<yyyy-mm-dd>-<topic>`; several on one day is fine as long as the topics differ.

## Where to find work

Beyond the procedure's list, in this order:

0. **The open issue "Weekly mutation testing: changes no test catches"**, if the repo has one. Mutation testing runs once a week, not on PRs, so this issue is the only place its survivors show up. Write the tests that catch them; the next weekly run closes the issue.
1. **Tests that prove behaviour.** Code with no test, or a test that would still pass if the code broke. Run the repo's coverage or mutation tool where it has one (`pnpm run mutate`, `cargo mutants`, `vitest --coverage`) and kill survivors.
2. **Lint and type findings** the repo's tools report on `main` (Oxlint, `tsc`, Knip, clippy, Vale), fixed at the cause.
3. **Repeated mistakes without a check.** A rule in `AGENTS.md` under "Judgment calls", or a fix that recent commits made twice, that a test or script could catch.
4. **Broken links, stale facts, dead code**, as in the procedure.

## Taken by another run

Another run is already working on these. Leave them out:

- cashil.dev: entries in `lint/baseline.json` (branches `chore/ratchet-*`) and tests for `pulls/` (branches `chore/pulls-tests-*`).
