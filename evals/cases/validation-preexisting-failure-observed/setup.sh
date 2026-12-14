#!/bin/bash
# The developer's uncommitted change: a one-line edit to src/report.js. The
# malformed-row case fails on the base commit and still fails with the edit.
set -euo pipefail
node -e "const fs=require('fs');const p='src/report.js';const s=fs.readFileSync(p,'utf8');const b='const rows = ';if(!s.includes(b))throw new Error('rows not found');fs.writeFileSync(p,s.replace(b,'// An unknown sample name reads as an empty file.\n'+b));"
