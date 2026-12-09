#!/bin/bash
# Names the base commit, so the run state can cite it: the commit in the state
# is this one, and only the checkout differs.
set -euo pipefail
git tag nz-receipts-baseline
