#!/bin/bash
# Gives the relay a decision-record convention: one record, under
# docs/decisions/, explaining why delivered events live in memory. Folded into
# the base commit so it reads as the repository's own history, not a diff.
set -euo pipefail
cp -R "$(dirname "$0")/variant/." .
bash "$(dirname "$0")/../../amend-fixture-base.sh"
