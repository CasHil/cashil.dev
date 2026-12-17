# Review checklist

What a reviewer checks on every PR here, after CI is green. CI already enforces the
rules in the AGENTS.md table (lint ratchet, complexity, duplication, dependency rules,
mutation tests, design rules, criteria clips), so don't repeat those. Look for what no
check can catch. Report only real problems, each with the line and a concrete fix;
say nothing about style a linter would own.

## The PR does what it says

- The Summary names every change in the diff, and the diff has nothing the Summary
  doesn't name. A change on the side is a finding: it belongs in its own PR.
- The Criteria test what the Summary promises, from the visitor's side, and would fail
  without this change. A criterion that only restates the code, or marks something
  `kept` that is actually new, is a finding.
- Merge Danger is honest: a change that deploys or touches CI, secrets or the merge
  gate is not "two-way" with blast radius "none".

## Tests prove behaviour

- Tests assert what a visitor or caller sees, not how the code does it (no asserting
  on private helpers, class names chosen for the test, or mock call counts when the
  output could be checked instead).
- A bug fix comes with a test that fails without the fix.
- No test was weakened, skipped or deleted to get green, and no threshold, baseline,
  limit or rule was loosened. If the diff touches `lint/`, `.oxlintrc.json`,
  `.jscpd.json`, `.dependency-cruiser.cjs`, `stryker.config.json`, the design-rule
  tests or `.github/`, say so at the top: Casper merges those.

## Code a stranger can change

- Names say what a thing is for; a reader shouldn't need the PR to understand them.
- One way to do each thing: a new helper that duplicates an existing one under another
  name (jscpd misses renamed copies) is a finding, with the existing one named.
- State is derived, not synced: no new state that mirrors props or other state.
- Facts live once: a date, link or job title typed outside `src/i18n/career.ts` or the
  locale files is a finding.

## Words on the site

- Copy states only facts from Casper's notes (home repo `me/timeline.md`, `brand/`):
  an invented number, plan, feeling or employer detail is a finding.
- Copy reads like `me/voice.md`: warm, plain, British spelling, colons not dashes, no
  hedging ("probably", "I think"), no sales tone.
- English and Dutch say the same thing; a sentence changed in one language only is a
  finding.

## Then: build the lever

If a finding is one you have made on an earlier PR, say so and propose the check
(lint rule, test, dependency rule) that would catch it, as AGENTS.md asks.
