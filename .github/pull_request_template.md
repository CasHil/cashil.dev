<!-- The `pr` skill. About the change, never the tool that made it. The merge gate
checks the three headings. -->

## Summary

<!-- The intent in one or two lines: what a visitor should see differently, and why.
Then the smallest view that makes it clear (a diff sketch or tree). Casper checks the
evidence against this, so name every change you meant to make. -->

## Criteria

<!-- At most three things the person who asked for this change would check, taken
from the conversation (Casper doesn't write these). Each one is a page and the steps
a visitor takes; CI plays them on the preview and posts a clip of each. Steps and
page options: proof/README.md. More than three warns "looks like two changes". -->

1. **<what holds once this is merged>**
   Page: /
   - click "<button or link text>"
   - see "<text that proves it>"

## Evidence

CI comments the views that changed, cropped, before (main) next to after, and a clip
per criterion. A change it
shows that isn't in the Summary, or one it misses, means the PR isn't done.

<!-- Add test or check output here when the change isn't visible. -->

## Merge Danger

**Door:** <!-- one-way or two-way; merging deploys to production -->

**Blast Radius:** <!-- one word -->
