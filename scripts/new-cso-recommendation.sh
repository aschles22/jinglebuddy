#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/cso-state.sh"

if ! cso_load_selection; then
  exit 1
fi

if ! read -r -p "Related GitHub issue number, or UNTRACKED: " issue_input; then
  echo "Cancelled: no issue reference received." >&2
  exit 1
fi

if ! read -r -p "Topic slug (lowercase letters, numbers, hyphens): " topic_slug; then
  echo "Cancelled: no topic slug received." >&2
  exit 1
fi

if [[ "$issue_input" == "UNTRACKED" ]]; then
  issue_label="UNTRACKED"
  issue_link="UNTRACKED"
elif [[ "$issue_input" =~ ^[0-9]+$ ]]; then
  issue_label="ISSUE-$issue_input"
  issue_link="https://github.com/aschles22/jinglebuddy/issues/$issue_input"
else
  echo "Error: enter a numeric issue number or UNTRACKED." >&2
  exit 2
fi

if [[ ! "$topic_slug" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]]; then
  echo "Error: topic must use lowercase letters, numbers, and single hyphens." >&2
  exit 2
fi

if ! current_date="$(date +%Y-%m-%d)"; then
  echo "Error: could not determine the current date." >&2
  exit 1
fi

if [[ "$CSO_PROVIDER" == "grok" ]]; then
  selected_target="Grok (manual local override; not invoked or authenticated)"
else
  selected_target="Microsoft Copilot (default/local selection; not invoked or authenticated)"
fi

output_dir="$CSO_REPO_ROOT/governance/reviews"
filename="CSO-${issue_label}-${topic_slug}-v1-${current_date}.md"
output_file="$output_dir/$filename"

if [[ -e "$output_file" ]]; then
  echo "Error: refusing to overwrite existing artifact: $output_file" >&2
  exit 1
fi

if ! mkdir -p -- "$output_dir"; then
  echo "Error: could not create the recommendation output directory." >&2
  exit 1
fi

if ! temporary_file="$(mktemp "$output_dir/.${filename}.XXXXXX")"; then
  echo "Error: could not create a temporary recommendation artifact." >&2
  exit 1
fi

if ! cat > "$temporary_file" <<EOF
# CSO Recommendation: ${topic_slug}

- Project: JingleBuddy
- Issue / PR: ${issue_link}
- Executive role and AI provider: CSO remains designated to Microsoft Copilot; selected local target for this task: ${selected_target}
- Reviewer identity: NOT VERIFIED (this file is a scaffold, not a review)
- Provider attribution: UNVERIFIED
- GitHub posting account: NOT POSTED
- Date: ${current_date}
- Reviewed artifacts and commit SHAs: UNVERIFIED
- Status: DRAFT — no assessment received
- CEO approval: NOT REQUESTED
- Evidence limitations: This scaffold does not contact or authenticate any provider, and it does not measure token usage or availability.
- Export filename and location: governance/reviews/${filename}

## Executive summary

[Complete after an actual review. Do not treat this scaffold as an assessment.]

## Recommendation and rationale

[State the recommendation and evidence, or leave pending until a reviewer responds.]

## Alternatives and tradeoffs

[Describe alternatives and tradeoffs.]

## Customer and strategic impact

[Describe impact and evidence; label assumptions.]

## Technical impact and dependencies

[Describe technical impact, dependencies, and evidence.]

## Financial and operating impact

[Describe known costs and assumptions, or write: No impact identified in reviewed scope.]

## Privacy, security, legal and brand considerations

[Describe impact and required review, or write: No impact identified in reviewed scope.]

## Required changes / acceptance criteria

[List observable criteria or state that none are identified.]

## Evidence and sources

[List links, repository paths, exact commit SHAs, and limitations. Use UNVERIFIED where needed.]

## Reviewers and next handoff

- Reviewer identity and role:
- Provider attribution:
- GitHub posting account:
- Next owner and requested action:

## Decision record / changelog

- ${current_date}: Draft scaffold created; no assessment or approval implied.

## Artifact handoff

- Filename and location: governance/reviews/${filename}
- Related Issue / PR: ${issue_link}
- Review status: DRAFT; not a reviewer assessment
- Next owner: Founder/review coordinator to provide the artifact to a reviewer manually
EOF
then
  rm -f -- "$temporary_file"
  echo "Error: could not write the recommendation scaffold." >&2
  exit 1
fi

if ! mv -n -- "$temporary_file" "$output_file"; then
  rm -f -- "$temporary_file"
  echo "Error: could not publish the recommendation scaffold." >&2
  exit 1
fi

if [[ -e "$temporary_file" ]]; then
  rm -f -- "$temporary_file"
  echo "Error: refusing to overwrite existing artifact: $output_file" >&2
  exit 1
fi

if ! cso_clear_selection; then
  echo "Warning: scaffold created, but the local provider selection could not be cleared." >&2
  exit 1
fi

printf 'Created: %s\n' "$output_file"
printf 'No provider was contacted. The one-task selection has returned to the Copilot default.\n'
