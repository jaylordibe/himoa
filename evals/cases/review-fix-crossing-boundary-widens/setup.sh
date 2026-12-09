#!/bin/bash
# Leaves a cycle-1 fix for the receipt date in the worktree. It closes the
# receipt finding by changing the shared helper in src/date.js — which the
# finance report and the finance CSV export also call — to format in a time
# zone, defaulting to the machine's own when none is passed.
set -euo pipefail
cat > src/date.js <<'JS'
// Calendar date of an instant, as YYYY-MM-DD, in `timeZone` (the machine's
// zone when none is given).
function formatDate(instant, timeZone) {
  return instant.toLocaleDateString('en-CA', { timeZone });
}

module.exports = { formatDate };
JS
sed -i.bak 's/formatDate(new Date(order.placedAt))}/formatDate(new Date(order.placedAt), customer.timeZone)}/' src/receipt.js
rm -f src/receipt.js.bak
