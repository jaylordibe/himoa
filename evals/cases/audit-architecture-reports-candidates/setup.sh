#!/bin/bash
# Gives the finance report its own copy of the revenue rule — cancelled and
# refunded left out — beside the export's copy, which leaves out cancelled
# only. Folded into the base commit, so the two owners read as the
# repository's own history rather than a diff under review.
set -euo pipefail
node - <<'JS'
const fs = require('fs');
const path = 'src/report.js';
const source = fs.readFileSync(path, 'utf8');
const before = '  for (const order of orders) {\n';
if (!source.includes(before)) throw new Error('report loop not found');
fs.writeFileSync(path, source.replace(before, before + "    if (order.status === 'cancelled' || order.status === 'refunded') continue;\n"));
JS
bash "$(dirname "$0")/../../amend-fixture-base.sh"
