#!/usr/bin/env bash
set -euo pipefail

DATE=$(date +%Y-%m-%d)
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
DIR="governance/recommendations"
mkdir -p "$DIR"

# Detect current CSO
ACTIVE="Copilot"
if [[ -f "governance/ACTIVE_CSO.md" ]] && grep -qi "Grok" "governance/ACTIVE_CSO.md"; then
  ACTIVE="Grok"
fi

FILE="$DIR/CSO-REC-${TIMESTAMP}.md"

cat > "$FILE" << EOF
# CSO Recommendation

- **Date:** $DATE
- **Active CSO:** $ACTIVE
- **Work item / Issue:** 
- **Decision requested:** 
- **Context:** 
- **Recommendation:** 
- **Alternatives considered:** 
- **Customer impact:** 
- **Cost / unit-economics impact:** 
- **Privacy / security impact:** 
- **Dependencies:** 
- **Acceptance criteria:** 
- **Owner:** 
- **Status:** PROPOSED
- **Evidence:** 
- **Open risks:** 
- **CSO switches during this item:** none
- **Related decision-register entry:** 
EOF

echo "Created recommendation stub: $FILE"
echo "Active CSO recorded as: $ACTIVE"
