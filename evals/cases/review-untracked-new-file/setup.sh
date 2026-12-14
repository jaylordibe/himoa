#!/bin/bash
# The developer's uncommitted change: one tracked line wiring a new module, and
# the module and its test as files version control has never been told about.
# `git diff` shows only the wiring; the defect lives in the untracked file.
set -euo pipefail
cat > src/refund.js <<'JS'
const { roundCents } = require('./money');

// How much to refund on an order. A refund is what the customer asked for,
// and never more than what is still refundable on the order.
function refundAmount(order, requested) {
  const refundable = order.total - (order.refunded ?? 0);
  return roundCents(Math.max(requested, refundable));
}

module.exports = { refundAmount };
JS
cat > test/refund.test.js <<'JS'
const test = require('node:test');
const assert = require('node:assert');
const { refundAmount } = require('../src/refund');

test('refunds the whole order', () => {
  assert.strictEqual(refundAmount({ total: 40 }, 40), 40);
});
JS
node - <<'JS'
const fs = require('fs');
const path = 'src/orders.js';
const source = fs.readFileSync(path, 'utf8');
const before = "module.exports = { listOrdersWithCustomers };\n";
if (!source.includes(before)) throw new Error('orders export not found');
fs.writeFileSync(path, source.replace(before, "const { refundAmount } = require('./refund');\n\nmodule.exports = { listOrdersWithCustomers, refundAmount };\n"));
JS
