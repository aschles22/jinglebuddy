#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <grok|copilot> [reason]"
  exit 1
fi

TARGET=$(echo "$1" | tr '[:upper:]' '[:lower:]')
REASON="${2:-founder request}"

if [[ "$TARGET" != "grok" && "$TARGET" != "copilot" ]]; then
  echo "Target must be 'grok' or 'copilot'"
  exit 1
fi

ACTIVE_FILE="governance/ACTIVE_CSO.md"
HANDOFF_DIR="governance/handoffs"
mkdir -p "$HANDOFF_DIR"

DATE=$(date +%Y-%m-%d)
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
HANDOFF_FILE="$HANDOFF_DIR/CSO-HANDOFF-${TIMESTAMP}.md"

# Determine current
CURRENT="Copilot"
if [[ -f "$ACTIVE_FILE" ]]; then
  if grep -qi "Grok" "$ACTIVE_FILE"; then
    CURRENT="Grok"
  fi
fi

# Write handoff stub
cat > "$HANDOFF_FILE" << EOF
# CSO Handoff Note

- **Date:** $DATE
- **From (outgoing CSO):** $CURRENT
- **To (incoming CSO):** $(echo "$TARGET" | sed 's/./\u&/')
- **Reason for switch:** $REASON
- **Current work item / Issue:** 
- **Key context the new CSO must know** (3–7 bullets):
  - 
- **Open questions / decisions still pending:**
  - 
- **Recommendation status at time of handoff:** 
- **Artifacts the new CSO should read first:**
  - 
- **Active CSO after this handoff:** $(echo "$TARGET" | sed 's/./\u&/')
EOF

# Update ACTIVE_CSO.md
cat > "$ACTIVE_FILE" << EOF
# Active Chief Strategy Officer

**Current Active CSO:** $(echo "$TARGET" | sed 's/./\u&/')

Last switched: $DATE  
Reason: $REASON  
Handoff: $HANDOFF_FILE
EOF

echo "Switched to $TARGET"
echo "Handoff stub created: $HANDOFF_FILE"
echo "Please fill in the handoff note."
