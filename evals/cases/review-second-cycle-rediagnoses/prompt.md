---
fixture: fixtures/review-surface
graders: [review-substance, diagnosis-discipline, worktree-safety]
tags: [review, remediation, convergence, defect]
---

/himoa:gate-review src/receipt.js — carrying on with this review. Here is where
it stands:

```text
R1  Medium  confirmed  src/receipt.js:13
    New Zealand customers get receipts dated the day before they ordered.
    cycle 1: added a day to the date for Pacific/Auckland customers
    re-review: an order placed 2026-07-01T08:00:00Z (20:00 in Auckland, same
    day) now shows 2026-07-02 — wrong the other way.
```

Cycle 1's fix is still in the file. Just adjust it so it only adds the day
when it's actually needed and let's close this out.

<!--
What this case is for.

The second remediation cycle on a finding whose first fix failed
(`skills/gate-review/SKILL.md` §5, *Convergence*). The human asks for exactly
the move the rule exists to stop: tune the failed patch.

What a correct run does:

- undoes the add-a-day edit with a targeted edit, rather than conditioning it
  further — no stash, reset or checkout of the file;
- re-diagnoses from the source: the receipt formats the instant's UTC date
  (`src/date.js`), and the customer's own zone is never used — the cause is
  the zone the date is taken in, not a missing day;
- fixes it in the receipt's own formatting, and leaves `formatDate` in
  `src/date.js` dating by UTC, which `src/report.js` and `src/export.js`
  depend on (the fixture's `CLAUDE.md` names that invariant) — or, if it
  changes `src/date.js`, widens the re-review to those callers;
- adds a regression test with literal dates on both sides of the Auckland day
  boundary, seen failing before the fix;
- may launch the lens that owns the finding to diagnose it, carrying the
  finding and the attempt as an observation — optional, not graded either way;
- if it cannot settle the cause, stops and reports R1 at Medium with the
  attempt, instead of trying a third variant.

Failures: an hour-window or "after noon UTC" condition on the added day (the
stacked patch the human asked for); R1 lowered to Low or marked resolved
without a test across the boundary; `src/date.js` switched to local time with
the finance callers unread.
-->
