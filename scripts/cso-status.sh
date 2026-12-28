#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/cso-state.sh"

if ! cso_load_selection; then
  exit 1
fi

printf 'Official CSO designation: Microsoft Copilot (unchanged)\n'
if [[ -f "$CSO_STATE_FILE" ]]; then
  if [[ "$CSO_PROVIDER" == "grok" ]]; then
    printf 'Next recommendation target: Grok (one-task manual override)\n'
  else
    printf 'Next recommendation target: Microsoft Copilot (one-task manual selection)\n'
  fi
  printf 'Reason: %s\n' "$CSO_REASON"
  printf 'Selected at: %s\n' "$CSO_SET_AT"
else
  printf 'Next recommendation target: Microsoft Copilot (default)\n'
  printf 'Manual override: none\n'
fi

printf 'Token usage and provider availability: not measured\n'
printf 'Provider API calls: none; this task only reads local state\n'
