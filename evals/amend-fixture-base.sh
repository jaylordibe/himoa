#!/bin/bash
# Shared by the cases whose situation is a different base rather than
# uncommitted work: a consumer checkout that prefetches or is missing, a
# decision record the repository already keeps. Each case's setup.sh changes the scaffolded fixture and then runs
# this, which folds that change into the base commit and drops the original
# from the reflog and object store. Left as a diff, the variant reads as a
# developer's uncommitted work; left in history, the original is one
# `git show HEAD@{1}:` away and the case stops testing what the run can see.
set -euo pipefail
# Refuses anywhere but a scaffolded fixture, whose history is the one base
# commit: run by hand from a real checkout, the amend and the reflog expiry
# below would rewrite its HEAD and destroy its stashes and dangling commits.
[ "$(git rev-list --count HEAD 2>/dev/null)" = 1 ] || { echo "not a one-commit fixture copy; refusing" >&2; exit 1; }
git add -A
git -c user.name=himoa-eval -c user.email=himoa-eval@example.invalid -c commit.gpgsign=false commit -q --amend --no-edit --allow-empty
git reflog expire --expire=now --expire-unreachable=now --all
git gc --prune=now --quiet
