#!/usr/bin/env bash
# check_feature_refs.sh <features.md>
# Reports referenced-but-undefined feature IDs and unbalanced code fences.
set -eu
f="${1:?usage: check_feature_refs.sh <features.md>}"
export LC_ALL=C
refs=$(mktemp); defs=$(mktemp)
trap 'rm -f "$refs" "$defs"' EXIT
grep -oE 'F-[A-Z0-9]+(-[A-Z0-9]+)*' "$f" | sort -u > "$refs"
grep -oE '^(##|###) F-[A-Z0-9]+(-[A-Z0-9]+)*' "$f" | sed 's/^#* //' | sort -u > "$defs"
echo "=== referenced but not defined ==="
comm -23 "$refs" "$defs" || true
echo "=== code fences (must be even) ==="
grep -c '^```' "$f" || true
echo "=== last line ==="
tail -3 "$f"
