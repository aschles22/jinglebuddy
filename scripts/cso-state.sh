#!/usr/bin/env bash

CSO_SCRIPTS_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
CSO_REPO_ROOT="$(cd -- "$CSO_SCRIPTS_DIR/.." && pwd)"

if ! command -v git >/dev/null 2>&1; then
  echo "Error: git is required to locate repository-local CSO state." >&2
  return 1
fi

if ! CSO_GIT_STATE_PATH="$(git -C "$CSO_REPO_ROOT" rev-parse --git-path cso-next-recommendation)"; then
  echo "Error: could not locate the repository git directory." >&2
  return 1
fi

case "$CSO_GIT_STATE_PATH" in
  /*) CSO_STATE_FILE="$CSO_GIT_STATE_PATH" ;;
  *) CSO_STATE_FILE="$CSO_REPO_ROOT/$CSO_GIT_STATE_PATH" ;;
esac

cso_load_selection() {
  CSO_PROVIDER="copilot"
  CSO_REASON=""
  CSO_SET_AT=""

  if [[ ! -f "$CSO_STATE_FILE" ]]; then
    return 0
  fi

  local key value saw_provider=0 saw_reason=0 saw_set_at=0
  while IFS='=' read -r key value || [[ -n "$key" ]]; do
    case "$key" in
      provider)
        CSO_PROVIDER="$value"
        saw_provider=1
        ;;
      reason)
        CSO_REASON="$value"
        saw_reason=1
        ;;
      set_at)
        CSO_SET_AT="$value"
        saw_set_at=1
        ;;
      "") ;;
      *)
        echo "Error: unrecognized field in local CSO selection state: $key" >&2
        return 1
        ;;
    esac
  done < "$CSO_STATE_FILE"

  if [[ "$saw_provider" -ne 1 || "$saw_reason" -ne 1 || "$saw_set_at" -ne 1 ]]; then
    echo "Error: local CSO selection state is missing required fields." >&2
    return 1
  fi

  if [[ ! "$CSO_REASON" =~ [^[:space:]] ]]; then
    echo "Error: local CSO selection state has an empty reason." >&2
    return 1
  fi

  case "$CSO_PROVIDER" in
    copilot|grok) ;;
    *)
      echo "Error: invalid provider in local CSO selection state." >&2
      return 1
      ;;
  esac
}

cso_write_selection() {
  local provider="$1"
  local reason="$2"
  local set_at temporary_file

  case "$provider" in
    copilot|grok) ;;
    *)
      echo "Error: provider must be 'copilot' or 'grok'." >&2
      return 2
      ;;
  esac

  reason="${reason//$'\r'/ }"
  reason="${reason//$'\n'/ }"
  if [[ ! "$reason" =~ [^[:space:]] ]]; then
    echo "Error: a non-empty switch reason is required." >&2
    return 2
  fi

  if ! set_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"; then
    echo "Error: could not determine the current UTC time." >&2
    return 1
  fi

  umask 077
  if ! mkdir -p -- "$(dirname -- "$CSO_STATE_FILE")"; then
    echo "Error: could not create the local git state directory." >&2
    return 1
  fi

  if ! temporary_file="$(mktemp "${CSO_STATE_FILE}.XXXXXX")"; then
    echo "Error: could not create temporary CSO state." >&2
    return 1
  fi

  if ! {
    printf 'provider=%s\n' "$provider"
    printf 'set_at=%s\n' "$set_at"
    printf 'reason=%s\n' "$reason"
  } > "$temporary_file"; then
    rm -f -- "$temporary_file"
    echo "Error: could not write local CSO state." >&2
    return 1
  fi

  if ! mv -f -- "$temporary_file" "$CSO_STATE_FILE"; then
    rm -f -- "$temporary_file"
    echo "Error: could not save local CSO state." >&2
    return 1
  fi
}

cso_clear_selection() {
  if ! rm -f -- "$CSO_STATE_FILE"; then
    echo "Error: could not clear the one-task CSO selection." >&2
    return 1
  fi
}
