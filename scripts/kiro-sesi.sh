#!/usr/bin/env bash
# Print the Kiro CLI session id for a session log header.
# Picks the newest NON-EMPTY session transcript whose first user prompt contains $1
# (e.g. "Task P7-2"). Empty `subagent` stubs (0-byte .jsonl, created by later
# /usage calls) are skipped — they hold no output a reviewer could read.
# Usage: scripts/kiro-sesi.sh "Task P7-2" [sessions-dir]
set -euo pipefail
corak="${1:?usage: kiro-sesi.sh <prompt substring> [dir]}"
dir="${2:-$HOME/.kiro/sessions/cli}"
for f in $(ls -t "$dir"/*.jsonl 2>/dev/null); do
  [ -s "$f" ] || continue
  if head -n 1 "$f" | grep -F -- "$corak" >/dev/null; then
    basename "$f" .jsonl
    exit 0
  fi
done
echo "no non-empty Kiro session contains: $corak" >&2
exit 1
