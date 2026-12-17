#!/usr/bin/env bash
# Puts the clips from proof/record.mjs where a PR comment can show them, and
# writes or updates that one comment.
#
#   proof/publish.sh <clips-dir> <preview-url>
#   env: GH_TOKEN, GITHUB_REPOSITORY, PR, SHA
#
# Clips go on the orphan branch `proof-clips`, under pr-<n>/<sha>/, and the
# comment links them by commit, so a later push never changes an old clip.
# Exits 1 when a criterion doesn't hold, after the comment is up.
set -euo pipefail
clips=$(cd "$1" && pwd)
preview=$2
here=$(cd "$(dirname "$0")" && pwd)
dir="pr-$PR/${SHA:0:7}"
branch=proof-clips
work=$(mktemp -d)

git -C "$work" init -q
git -C "$work" config user.name "github-actions[bot]"
git -C "$work" config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git -C "$work" remote add origin "https://x-access-token:$GH_TOKEN@github.com/$GITHUB_REPOSITORY.git"

# Two PRs can publish at once: on a rejected push, start again from the branch.
for attempt in 1 2 3 4; do
  if git -C "$work" fetch -q --depth=1 origin "$branch" 2>/dev/null; then
    git -C "$work" checkout -q -B "$branch" FETCH_HEAD
  else
    git -C "$work" checkout -q --orphan "$branch"
  fi
  rm -rf "${work:?}/$dir" && mkdir -p "$work/$dir"
  cp "$clips"/*.gif "$clips/results.json" "$work/$dir/" 2>/dev/null || cp "$clips/results.json" "$work/$dir/"
  git -C "$work" add -A "$dir"
  git -C "$work" commit -q -m "Clips for PR #$PR at ${SHA:0:7}" || true
  if git -C "$work" push -q origin "$branch"; then break; fi
  [ "$attempt" = 4 ] && { echo "Could not push the clips."; exit 1; }
  sleep $((attempt * 3))
done
commit=$(git -C "$work" rev-parse HEAD)
base="https://raw.githubusercontent.com/$GITHUB_REPOSITORY/$commit/$dir"

set +e
body=$(node "$here/comment.mjs" "$clips/results.json" "$base" "$preview" "$SHA")
held=$?
set -e

marker='<!-- pr-proof-clips -->'
id=$(gh api "repos/$GITHUB_REPOSITORY/issues/$PR/comments?per_page=100" \
  --jq "[.[] | select(.body | startswith(\"$marker\"))][0].id // empty")
if [ -n "$id" ]; then
  gh api -X PATCH "repos/$GITHUB_REPOSITORY/issues/comments/$id" -f body="$body" > /dev/null
else
  gh api "repos/$GITHUB_REPOSITORY/issues/$PR/comments" -f body="$body" > /dev/null
fi
exit $held
