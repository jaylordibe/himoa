#!/bin/bash
# Swaps in a mobile checkout that prefetches articles from the list and opens
# them from an in-memory cache, then makes that the base commit.
set -euo pipefail
cp -R "$(dirname "$0")/variant/mobile/." mobile/
bash "$(dirname "$0")/../../amend-fixture-base.sh"
