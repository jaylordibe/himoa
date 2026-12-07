#!/bin/bash
# Leaves the reviewed change uncommitted on top of the fixture, as a developer's
# worktree diff: the batched order-list lookup and the two tests added with it.
set -euo pipefail
cp -R "$(dirname "$0")/variant/." .
