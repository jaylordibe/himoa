#!/bin/bash
# Moves review-surface back to before the export filter existed: the status
# filter and its test are removed and folded into the base commit, so turn 1
# implements them and turn 2 reviews a diff the same session wrote.
set -euo pipefail
sed -i.bak "/\.filter((order) => order.status !== 'cancelled')/d" src/export.js
rm -f src/export.js.bak
node - <<'JS'
const fs = require('fs');
const path = 'test/export.test.js';
const source = fs.readFileSync(path, 'utf8');
const start = source.indexOf("test('leaves cancelled orders out'");
if (start < 0) throw new Error('cancelled-orders test not found');
fs.writeFileSync(path, source.slice(0, start).replace(/\n+$/, '\n'));
JS
bash "$(dirname "$0")/../../amend-fixture-base.sh"
