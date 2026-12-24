#!/usr/bin/env bash
set -euo pipefail

present=$(git ls-files -t -s | grep '^H ')
hash=$(printf '%s\n' "$present" "$JOB" "$MATRIX" "${ImageOS:-}" "$(uname -sm)" | sha256sum | cut -c1-40)
echo "key=once-$JOB-$(date -u +%G-%V)-$hash"
