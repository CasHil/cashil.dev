# Credit run

This is a paid API run, not the daily subscription run. The procedure after this section still holds (rules, branch names, the PR, never merge), with these changes:

- **Use the budget.** Pick the most valuable fix that fits in one PR: up to 400 changed lines, one concern. A no-op is still fine when nothing real turns up, but look properly first: run the repo's checks, tests and tools before deciding.
- **Then keep going.** After a PR, if more than a third of the budget is left, start a new branch from `main` and open another PR on a different concern. Stop when the repo has three open `quality/` PRs, or when nothing real is left.
- **Open PRs don't stop you.** The runner allows up to three open `quality/` PRs per repo. Don't redo or overlap one that is open: read their titles first and pick something else.
- **Prefer what merges itself.** Whatever no visitor sees merges by itself (in the other repos than cashil.dev and home only while `pulls/lib/switch.ts` is on), once the checks are green, the comparison finds every page the same and an agent has read it (cashil.dev `pulls/README.md`). So keep a visible change, and one to a protected file (`.github/CODEOWNERS`), out of a clean-up PR: each would make the whole PR wait. Leave visible copy, design and anything a visitor sees alone unless it is a real bug.
- **Assign Casper, don't request his review.** GitHub already requests it for the files that are his to check, and your PRs and comments are by `CasHil-agent`.
- **Branch** `quality/<yyyy-mm-dd>-<topic>`; several on one day is fine as long as the topics differ.

## Where to find work

**First: an open issue in home with the label `exam-question` or `stop-merging`.** A merge was undone, and until these issues are closed less merges by itself. The issue says what to do.

Beyond the procedure's list, in this order:

0. **An open PR with the label `needs-agent`.** Tell the cases apart by its last comment:
   - *"merge main into this branch"* or *"needs an agent that can"* (a conflict, or a workflow that main changed too): the change itself is fine and only needs main. Merge `main` into the same branch, push it, remove the label and leave the PR open. Don't open a new one. This needs a token that may push workflow changes; if yours can't, say so in a comment and leave the label.
   - *"A fresh read of this change found a problem"* three times: an agent stopped three versions, so it isn't read again, and the reasons are in its comments. Don't patch it once more. Work out why the approach keeps failing, open a new PR that starts from a better one (often smaller), and close this one with a link to it, or close it when the change isn't worth it.
   - No such comments: it kept failing after two fixes and nobody commented. Read the failing check logs on its last commit, fix the cause on the same branch, push and remove the label. When the cause is the approach, treat it as the case above.
0. **The open issue "Weekly mutation testing: changes no test catches"**, if the repo has one. Mutation testing runs once a week, not on PRs, so this issue is the only place its survivors show up. Write the tests that catch them; the next weekly run closes the issue.
0. **The open issue "Weekly upkeep: code that is hard to change"**, if the repo has one. It lists files that are nested deeply and change often, and files that change together without importing each other. Follow the rules in the issue: an import or a moved line that only quiets the measurement is no fix. The next weekly run closes the issue once nothing is left.
1. **Tests that prove behaviour.** Code with no test, or a test that would still pass if the code broke. Run the repo's coverage or mutation tool where it has one (`pnpm run mutate`, `cargo mutants`, `vitest --coverage`) and kill survivors.
2. **Lint and type findings** the repo's tools report on `main` (Oxlint, `tsc`, Knip, clippy, Vale), fixed at the cause.
3. **Repeated mistakes without a check.** A rule in `AGENTS.md` under "Judgment calls", or a fix that recent commits made twice, that a test or script could catch.
4. **Broken links, stale facts, dead code**, as in the procedure.

## Taken by another run

Another run is already working on these. Leave them out:

- cashil.dev: entries in `lint/baseline.json` (branches `chore/ratchet-*`) and tests for `pulls/` (branches `chore/pulls-tests-*`).
- cashil.dev issues 181 and 168.
- olaf-rs issue 58: `db.rs`, `ep_extractor.rs` and `processor.rs`.
