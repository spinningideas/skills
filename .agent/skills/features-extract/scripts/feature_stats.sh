#!/usr/bin/env bash
# feature_stats.sh <features.md>
# Emits per-prefix ### feature-heading counts for the identifier-scheme
# table's Features column, plus a total. Use in Pass 2 to verify the table.
set -eu
f="${1:?usage: feature_stats.sh <features.md>}"
export LC_ALL=C
grep -oE '^### F-[A-Z0-9]+' "$f" | sed 's/^### //' | sort | uniq -c
echo "total: $(grep -cE '^### F-[A-Z0-9]+' "$f")"
