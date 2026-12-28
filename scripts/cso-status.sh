#!/usr/bin/env bash
set -euo pipefail

ACTIVE_FILE="governance/ACTIVE_CSO.md"

if [[ ! -f "$ACTIVE_FILE" ]]; then
  echo "ACTIVE_CSO.md not found. Defaulting to Copilot."
  echo "Active CSO: Copilot"
  exit 0
fi

echo "=== Current CSO Status ==="
cat "$ACTIVE_FILE"
