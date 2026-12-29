<!-- The `pr` skill. About the change, never the tool that made it. The merge gate
checks the three headings. -->

## Summary

<!-- The intent in one or two lines: what a visitor should see differently, and why.
Then the smallest view that makes it clear (a diff sketch or tree). Casper checks the
evidence against this, so name every change you meant to make. At most 50 words
outside code blocks; stacking and merge notes go under Merge Danger. Check a draft:
`node .github/scripts/pr-body.ts body.md`. -->

## Criteria

<!-- Written FIRST, before any code: at most three acceptance tests, Given / When /
Then, from the conversation (Casper doesn't write these; he reviews them). CI plays
each on the preview and posts a clip, and replays it on main: a criterion that
already holds on main doesn't show this change and fails, unless its page says
"kept" (behaviour that must keep working). Steps and options: https://github.com/CasHil/doubletake/blob/main/docs/pages/criteria.md.
Only when nothing a visitor sees or does changes (tooling, CI), replace the list
with one line, "None: <why>". Anything else here fails the doubletake job. -->

1. **<what holds once this is merged>**
   Given /
   - When click "<button or link text>"
   - Then see "<text that proves it>"

## Evidence

CI comments the views that changed, cropped, before (main) next to after, and a clip
per criterion. A change it
shows that isn't in the Summary, or one it misses, means the PR isn't done.

<!-- Add test or check output here when the change isn't visible. -->

**Fresh eyes:** ready. <what was looked at, what it found, what changed>

<!-- The line above only for a change visitors see: someone who didn't make it judges it first, on a phone and at normal speed, and calls it ready. With "None:" under Criteria, delete it. -->

<!-- Over 400 changed lines (lockfiles, lint/baseline.json and images don't count)?
Split it. If it really can't be split, add a "## Why this can't be split" section
with the reason, or CI's size check fails. -->

## Merge Danger

**Door:** <!-- one-way or two-way; merging deploys to production -->

**Blast Radius:** <!-- one word -->
