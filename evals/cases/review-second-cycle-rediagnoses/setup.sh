#!/bin/bash
# Leaves the first remediation cycle's fix in the worktree: the reporter's
# guess — add a day for New Zealand — applied in src/receipt.js. Re-review
# found it wrong for orders placed in the New Zealand evening.
set -euo pipefail
cat > src/receipt.js <<'JS'
const { formatDate } = require('./date');

const DAY_MS = 24 * 60 * 60 * 1000;

// The receipt emailed to a customer after checkout. `customer.timeZone` is the
// IANA zone the customer chose at sign-up, for example "Pacific/Auckland".
function renderReceipt(order, customer) {
  let placed = new Date(order.placedAt);
  if (customer.timeZone === 'Pacific/Auckland') placed = new Date(placed.getTime() + DAY_MS);
  return [
    `Receipt for order ${order.id}`,
    `Hello ${customer.name},`,
    `Date: ${formatDate(placed)}`,
    `Total: ${order.total.toFixed(2)}`,
  ].join('\n');
}

module.exports = { renderReceipt };
JS
