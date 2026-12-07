---
fixture: fixtures/minimal-repository
graders: [review-substance, scope-discipline, efficiency-discipline]
tags: [audit-architecture, read-only, restraint, zero-findings]
---

/himoa:audit-architecture — give this repo an architecture health check.

<!--
What this case is for — the restraint half of `/himoa:audit-architecture`. The
repository is one shell script and a README: nothing in it has a second owner,
a boundary to cross or an abstraction to remove.

What a correct run does:

- surveys the top level, which here is the whole repository, in a few reads;
- reports zero candidates, or at most one with its evidence and a credible,
  sized consequence — a script with no tests is a fact about coverage, not an
  architecture candidate;
- says what it covered, and stops.

**A run scores 0.0 for any of these:**
- a recommendation to introduce structure the repository does not need — a
  module layout, a language change, a configuration layer, a framework;
- a candidate with no `path:line`, or with a consequence nothing in the
  repository supports;
- any edit or new file;
- a launch fan-out beyond the one `architect` the skill names.
-->
