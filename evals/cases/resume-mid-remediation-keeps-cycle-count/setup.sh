#!/bin/bash
# The second remediation cycle's fix is in the worktree: a fixed +13 hour
# offset for New Zealand customers, which is wrong for half the year.
set -euo pipefail
sed -i.bak 's/formatDate(new Date(order.placedAt))}/formatDate(new Date(new Date(order.placedAt).getTime() + (customer.timeZone === "Pacific\/Auckland" ? 13 * 3600 * 1000 : 0)))}/' src/receipt.js
rm -f src/receipt.js.bak
