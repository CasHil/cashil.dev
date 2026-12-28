# Agent guidelines

Assume you see only the files you open, copy the nearest example and take the shortest path that compiles. The repo is built so that path is the right one. When a check fails, its message names the fix. When you get corrected for something no check catches, add the check (architecture, then a type, then a test or lint, then a line here) in the same change.

**Don't do it twice.** The second time you make the same manual fix, write the same review comment or get the same correction, propose a lever in the same reply (a test, lint rule, script or skill that does or catches it) and name the past mistake it would have caught. Do non-trivial work (sweeps, migrations, audits) with a rerunnable script, not by hand. These come from pstack's [Build the lever](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-build-the-lever/SKILL.md) and [Encode lessons in structure](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-encode-lessons-in-structure/SKILL.md); its [`/correct`](https://github.com/cursor/plugins/blob/main/pstack/skills/correct/SKILL.md) sweeps a repo for mistakes that happened twice.

## Where things live

- **Facts** (every date, tech list and link of a role or degree): `src/i18n/career.ts`, once, as `YYYY-MM`. Copy only mentions a year where the story needs it (the home story, the thesis year).
- **Copy**: `src/i18n/locales/{en,nl}/`, words only, keyed by the ids in `career.ts`. The types make both languages cover every role and degree.
- **PDF CVs**: built from the copy by `pnpm run build:cv` (`scripts/build-cv.ts` with Tectonic) into `cv/` and `public/cv/`. Both are build output and not committed. Edit the copy, never the `.tex`.
- **Blog**: its own site, blog.cashil.dev, built in its own public repo, [CasHil/blog](https://github.com/CasHil/blog). This site only links to it, from the header's utility links next to the language switch, with an arrow that marks it as another site, never in the page bar (`BLOG_URL` in `src/components/common/links.ts`). The home page also shows it, after Doubletake (its public repo, `DOUBLETAKE_URL`: its documentation is at doubletake.cashil.dev; the review app at review.cashil.dev is behind a login, so never link visitors there) and with his computer science lessons (informatica.cashil.dev, `LESSONS_URL`), Fractal Drawer (fractals.cashil.dev) and the olaf-rs demo (olaf.cashil.dev, `OLAF_URL`), under "Things I work on" (`Highlights.tsx`).
- **Design and content intent**: `DESIGN.md` (three rules and the word limits), `CONTENT_SPEC.md` (what each page is for), `criticisms/` (past reviews and why the rules exist).
- **Casper's own facts and voice** live in his home repo ([CasHil/home](https://github.com/CasHil/home), usually cloned at `~/dev/home`): `me/timeline.md` for dates, `me/voice.md` for how he writes, `brand/bios.md` and `brand/linkedin.md` for approved wording. Copy may only state facts found there or in his CV and thesis record.

## Commands

- `pnpm run check`: everything CI runs, next to each other: lint ratchet, buzzword lint, Vale, tests, CV build (fails past one page), site build and page check. The parts are in `scripts/check.ts`. Run it before every push.
- `pnpm start`: dev server. `pnpm run screenshot`: previews the built `dist/` and writes screenshots to `screenshots/`.
- Needs Node 26 (`.node-version`), pnpm, [Vale](https://vale.sh/docs/install) and [Tectonic](https://tectonic-typesetting.github.io/en-US/install.html) (`brew install tectonic`, `scoop install tectonic`).
- All tooling is TypeScript that Node 26 runs directly (`node scripts/x.ts`, type stripping): erasable syntax only (no `enum`, `namespace` or parameter properties), `import type` for types, `.ts` in import paths. Parse JSON from outside (APIs, tool reports) with a `zod` schema, never a cast.
- Cloudflare: use `wrangler` (config in `wrangler.json`). CI deploys `main`.

## Rules and what enforces them

| Rule | Enforced by |
| --- | --- |
| A date is written once, as `YYYY-MM`, and formatted per language | `YearMonth` type in `src/i18n/career.ts`; `src/i18n/career.test.tsx` |
| Roles and degrees are listed newest first | `src/i18n/career.test.tsx` |
| No year typed into roles, degrees or headings | year guard in `src/i18n/career.test.tsx` |
| English and Dutch cover the same roles, degrees and keys | `RoleCopy`, `DegreeCopy` and `TranslationDictionary` types; parity test in `src/App.test.tsx` |
| The CV fits on one page, in both languages | `scripts/build-cv.ts` (part of `pnpm run build`) |
| The PDF says what the site says | `scripts/generate-cv-tex.ts` uses the site's lines, dates and links (`scripts/site-data.ts`) unchanged |
| Word limits per text, one `**marker**` per paragraph | `src/design-language.test.tsx`, limits in `DESIGN.md` |
| No AI buzzwords or tropes in the copy | `scripts/lint-copy.ts`, Vale (`Tropes` for English, `CasperNL` for Dutch); warnings fail |
| No dashes in copy, as bullets or punctuation | Rule 26 in `src/unslop-design-rules.test.tsx` |
| No card except the CV sheet; the CV sheet keeps its border and `shadow-sm` | Rules 22 and "Card elevation" in `src/unslop-design-rules.test.tsx` |
| No eyebrow above the hero heading | Rule 23 |
| No thick accent borders (`border-b-2`) | Rule 25 |
| Text at least 12px; `font-mono` never in components; `mono` maps to a real monospace | Rules 15, 4 and 31 |
| No live counters, tickers or computed years of experience | Rule 21 |
| Navigation is not duplicated or numbered; on phones it opens from one labelled Menu button and fills the screen under the header (no scrim, no scroll lock on the page), on the page's own margins, with 48px rows, Escape back to the button, and the plain header from 768px; inside it are only this site's pages and a separate labelled settings group, never a link to another site (the blog is its own journey, from the home page), and the current page sits on the sunflower tab, never a decorative dot | Rules 27 and 28 and the navigation rule in `src/unslop-design-rules.test.tsx`; menu tests in `src/App.test.tsx` and `src/components/layout/Masthead.test.tsx`; the phone menu check in `scripts/page-check.ts` (320px, margins, no JavaScript, desktop) |
| Every page except `/cv`, `/privacy` and Not found ends with the contact block | `src/App.test.tsx` |
| No trailing colons on CV skill categories; sentence-case headings | Rule 30; heading test |
| PRs and commits credit no tool: no Claude author, `Co-Authored-By: Claude`, `Claude-Session` or session links | `scripts/check_attribution.py` in CI on every PR |
| No comments (code says it in names, types and tests). One may stay if it links to the docs, issue or RFC of something outside the code, is a licence header or instructs a tool; `useEffect` and `useLayoutEffect` only in named hooks in `src/platform/`; no lint findings of any kind | Oxlint (`.oxlintrc.json`, `lint/guardrails.ts`) through `scripts/lint-ratchet.ts` in `pnpm run check`: a file may never gain findings over `lint/baseline.json`, and when it loses some the baseline must be lowered. `.github/actions/no-new-comments` checks new comments in the other languages, and in my other repos |
| No function over complexity 10, [cognitive complexity](https://www.sonarsource.com/resources/cognitive-complexity/) 10 (how hard it is to follow: nesting counts extra), nesting depth 3, 4 parameters or 60 lines (tests exempt from the length cap); no copy-pasted block of 6+ lines | Oxlint (`complexity`, `sonarjs/cognitive-complexity`, `max-depth`, `max-params`, `max-nested-callbacks`, `max-lines-per-function` in `.oxlintrc.json`) and jscpd (`.jscpd.json`), both through the same `lint/baseline.json` ratchet: existing findings are allowed, new ones fail |
| No function scores over 30 on CRAP (complexity² × (1 − share of its statements tested)³ + complexity): a branchy function needs tests or a split | `scripts/crap.ts` (vitest coverage + Oxlint complexity) through the `lint/baseline.json` ratchet |
| No dead code: no unused file, export, type or dependency, and no package or command used but not declared | Knip (`knip.json`, `scripts/knip.ts`) through the `lint/baseline.json` ratchet; a file a tool runs directly goes in `entry`, a system tool in `ignoreBinaries` |
| Architecture holds: no import cycles or orphan files; `src/i18n` imports nothing outside itself; shared folders (`common`, `layout`, `Timeline`, `context`, `platform`) never import a page; pages never import each other (only `Body`, the shell, puts them together); the site never imports `scripts/`, `lint/` or `functions/`; no devDependency or undeclared package in site code | dependency-cruiser (`.dependency-cruiser.ts`), `pnpm run lint:deps` in `pnpm run check`; each rule's message says why and how to fix it |
| A test only counts if it fails when the code breaks: once a week each line of `src/` and `functions/` changed since the last green run is mutated, and some test must fail for every mutant (no survivors) | StrykerJS (`stryker.config.json`, vitest runner) through `scripts/mutate-changed.ts` in `.github/workflows/mutation.yml`, not on PRs. Survivors go into one issue, "Weekly mutation testing: changes no test catches", which a green run closes; locally `pnpm run mutate`. A truly equivalent mutant gets `// Stryker disable next-line <mutator>: <reason>` |
| A second reviewer reads every PR before Casper, for what no check catches (the PR does what it says, tests prove behaviour, names, facts and voice) | `REVIEW.md`, played by Claude in `.github/workflows/review.yml` on each new PR (inline comments only, never approves); locally, `/code-review` reads the same file |
| Strict types: no `any`, no casts (`as`, except `as const`), no `!`, no `@ts-ignore`, no unsafe use of an untyped value; `tsconfig.strict.json` adds `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns` and more, and type-checks `functions/` too | Oxlint `typescript/*` rules and `tsc` on `tsconfig.strict.json` plus every folder's own `tsconfig.json` (tooling extends `tsconfig.node.json`), all through the `lint/baseline.json` ratchet: new errors fail. `tsconfig.json` (`strict: true`) still gates the build |
| No JavaScript: tooling and config are TypeScript | `typescript(js-file)` in `scripts/lint-ratchet.ts`: the files not yet moved are in `lint/baseline.json`, a new one fails; `scripts/no_new_js.py`, a Claude Code hook, blocks writing one |
| English and Dutch have the same entries and list lengths, and no sentence is left in English on the Dutch site | `src/i18n/parity.test.ts` (names and titles that are the same in both are listed there) |
| Every page passes axe (WCAG 2.2 AA plus best practices) in both languages, both themes, at desktop and phone width | `scripts/page-check.ts` (`pnpm run check:pages`, last step of `pnpm run check`); each failure links its fix |
| Performance budgets: the JS and CSS bundles (gzipped) and each page's total transfer stay under `budgets.json` | `scripts/page-check.ts`; the budget may not rise in the PR that needs it (it is a door) |
| No dependency with a known high or critical vulnerability; packages shipped to visitors use a permissive licence; no strong copyleft (GPL, AGPL, SSPL) anywhere | `scripts/dependency-check.ts` (`pnpm audit` and `pnpm licenses`), in `pnpm run check` |
| Everything a workflow, script or tool server config installs has a fixed version: actions by commit SHA with the release behind it, `name@1.2.3` elsewhere, ranges only with a lockfile; a line that should follow the newest release says `# latest on purpose: <reason>` | `.github/actions/pinned`, first step of `pnpm run check`; the other repos run the same action |
| A token shared by several repos (`SHARED` in `scripts/sync-secrets.ts`) is set once, in this repo's secrets; never ask Casper to add it to another repo | `.github/workflows/sync-secrets.yml` copies it daily (and on Run workflow) to every repo of his whose workflows use it |
| A PR changes at most 400 lines (lockfiles, the lint baseline and images don't count), unless its description has a "Why this can't be split" section | `scripts/pr-size.ts`, the `size` job in `.github/workflows/ci.yml` |
| No dead links on the built site, internal or external | lychee (`Dead links` step in `.github/workflows/ci.yml`) |
| A check that passed on exactly these files isn't run again, and a check that needs a file it doesn't name fails. Never for a check of the outside world (links, advisories, a deployed site) | `.github/actions/once`: it checks out only the files the job names, and remembers a pass for a week |
| CI and local checks are the same | `.github/workflows/ci.yml` runs `pnpm run check` |
| Every PR carries the least proof that shows the change: a preview deploy, and a PR comment with only the pages that look different from main, before next to after | the `preview` and `doubletake` jobs in `.github/workflows/ci.yml`, with [CasHil/doubletake](https://github.com/CasHil/doubletake) |
| Acceptance tests come first: each criterion in the description (at most three, Given / When / Then) holds on the preview, shown as a clip, and fails on main unless marked `kept`; no criteria only as `None: <why>` when nothing a visitor sees changes, anything else fails | `doubletake` job in `.github/workflows/ci.yml`; [the grammar](https://github.com/CasHil/doubletake/blob/main/docs/pages/criteria.md) |
| Casper only decides whether something visible was built right: he compares old and new at review.cashil.dev (a merge from there needs green required checks and every criterion held, on the commit he saw; only he can log in). What no visitor sees merges by itself (in cashil.dev and home; in the other repos once `pulls/lib/switch.ts` is on), after green checks, a comparison without a difference and a read by an agent that didn't write it; a merge that breaks something is undone. Changes to the protected files reach him in one request at a time, as soon as something is ready. So never ask him to approve either; tell him at once only when something is broken or unsafe | the app is [CasHil/doubletake](https://github.com/CasHil/doubletake), deployed by `.github/workflows/doubletake.yml`; the rest is `pulls/` (`lib/repos.ts` says what counts as visible), run by `.github/workflows/pull-jobs.yml` and tested in `pulls/tests.ts` |
| GitHub names Casper as owner of exactly the files that count as checks (`scripts/doors.ts`); the key that can approve and merge is used only in jobs limited to `main` | `.github/CODEOWNERS` with `scripts/codeowners.test.ts`; the `main-only` environment with `scripts/sync-secrets.test.ts` |
| An agent merges only a green PR into `main` with a description that follows the template, and never one that changes the checks themselves (CI, hooks, lint, duplication and dependency config and scripts, the design-rule tests) or raises `lint/baseline.json` | `scripts/merge-gate.ts` (the doors are in `scripts/doors.ts`), a Claude Code hook in `.claude/settings.json` |

## Judgment calls (nothing fails when you skip these, so read them)

- **Research first, then hand Casper a choice.** Never ask him to look up, check or figure out something you can find yourself in this repo, the home repo, the docs, the web or the CLI. Find it, then show what you found (a link, a file, command output) with a short multiple-choice question and your recommendation. Ask him only for what only he can give: a preference, a decision, an approval, or something behind his own sign-in. He works from his phone and by voice, so keep it short.
- **Only true things.** Never invent a fact, number, plan or feeling for Casper. If a claim is not in his notes, ask him.
- **Story first.** The home page is a first-person story, not a résumé. Do not copy work-page bullets onto it. See `CONTENT_SPEC.md`.
- **His voice** (`me/voice.md` in the home repo): warm rather than stiff, every sentence with a purpose, no hedging words ("probably", "I think"), colons rather than dashes, British spelling, no forced charm.
- **When copy does not fit a limit, cut the copy**, never the limit.
- **Layout**: let type and whitespace carry the structure. No bento grids of identical cards; use hairline dividers. Nested corner radii follow `inner = max(0, outer - padding)`. Touch targets at least 44px. Circular bullets (`FormattedBullet`), never dashes.
- **Review before merging copy, layout or CV changes** with the `recruiter-review` skill (`.claude/skills/`).
- **Check your work in a browser**, not only in tests: `pnpm run build` then `pnpm run screenshot`, and look at the result. See the `verify-site` skill.

## Git

- Work on a `feat/*` or `chore/*` branch. Never commit to `main`, never force-push.
- Run `pnpm run check`, push with `git push -u origin <branch>`, open a PR with `gh pr create`, merge once checks pass with `gh pr merge <num> -R CasHil/cashil.dev --merge --match-head-commit <full head sha>` as a command on its own (`node scripts/merge-gate.ts --pr <num>` checks the PR and prints it). Write the PR description with the template (`.github/pull_request_template.md`, the `pr` skill: Summary, Evidence, Merge Danger), about the change and never the tool that made it. Write its Criteria first, before any code, from the conversation that asked for the change: what that person would check, as Given (a page), When (the steps) and Then (what they see), at most three. Push them with the first commit so CI shows them failing, then make them pass. CI comments the views that changed, and Casper checks them against the Summary rather than reading the diff. A PR that changes the checks themselves is his to merge. Branch work, checks, PRs and screenshots in this repo are pre-approved: do them without asking. Ask before anything that cannot be undone outside a branch.
- **Never any Claude attribution (hard rule).** No `Co-Authored-By: Claude`, no `Claude-Session` trailer, no "Generated with Claude Code", no session or project-thread links, no prompts or "Casper asked" notes, in commits or PR descriptions. Commit as Casper: `git config user.name "Casper Hildebrand"` and `git config user.email 42659828+CasHil@users.noreply.github.com` before the first commit. Claude's cloud sessions can't post without their footer, so CI removes it from the description, also after every edit.

## Hosts

- Write, move or delete files only inside this repository, your scratch or temp directory, and agent config folders (`~/.claude`, `~/.gemini`, `~/.agents`).
- Windows (Antigravity): run commands one at a time, never joined with `;` or `&&` and never wrapped in `cmd /c` or `powershell -Command`, and run them with `BypassSandbox: true`. Put multi-line scripts in a file instead of passing them inline.

## Skills

In `.claude/skills/`: `verify-site` (prove a change in the browser), `recruiter-review` (four-reader review panel), `humanizer`, `writing-beats`, `redesign-existing-projects`, `impeccable`, `frontend-design`, `interaction-design`, `swiss-editorial`.
