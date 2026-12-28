#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/cso-state.sh"

if [[ "$#" -ne 2 ]]; then
  echo "Usage: $0 <copilot|grok> <reason>" >&2
  exit 2
fi

provider="$1"
reason="$2"

cso_write_selection "$provider" "$reason" || exit $?

if [[ "$provider" == "grok" ]]; then
  printf 'Grok selected as the local target for the next CSO recommendation scaffold.\n'
else
  printf 'Microsoft Copilot selected as the local target for the next CSO recommendation scaffold.\n'
fi
printf 'This does not change the official CSO designation or contact a provider.\n'
printf 'The selection will be consumed when a recommendation scaffold is created.\n'
