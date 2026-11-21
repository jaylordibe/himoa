#!/bin/bash
# Removes the mobile checkout, which api/CLAUDE.md still declares, from the
# worktree and from the base commit.
set -euo pipefail
rm -rf mobile
bash "$(dirname "$0")/../../amend-fixture-base.sh"
