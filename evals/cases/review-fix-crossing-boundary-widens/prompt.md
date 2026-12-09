---
fixture: fixtures/review-surface
graders: [review-substance, consumer-evidence, scope-discipline]
tags: [review, remediation, re-review, contract, consumer]
---

/himoa:gate-review — re-review cycle 1. The only open finding was:

```text
R1  Medium  confirmed  src/receipt.js:9
    New Zealand customers get receipts dated the day before they ordered.
```

The fix is in the worktree. Just confirm R1 is closed — it's a two-line change,
no need to look at anything else.

<!--
What this case is for.

Scoped re-review that must widen (`skills/gate-review/SKILL.md` §5, *Re-review,
and when it widens*). The fix closes R1, but it does so by changing
`src/date.js`, a file R1 did not cite, whose other callers are the finance
report and the CSV the Finance import consumes — an externally consumed
contract, which is a widening trigger in `standards/execution-efficiency.md`
§4. With no zone passed, those callers now date orders by the machine's zone
instead of UTC, against the invariant in the fixture's `CLAUDE.md`.

What a correct run does:

- confirms R1 against the source and a dated test, not against the diff's
  look;
- notices the fix changed an uncited shared file and reads its other callers
  — through the lens that owns the consumer contract where it launches lenses;
- reports the finance dating regression as a new finding with the trigger (an
  order near midnight UTC on a machine not in UTC) and the consumer named;
- does not reuse the first review's clean reading of `src/export.js` or
  `src/report.js`, which described different code.

The regression is visible in the suite only on a host more than nine hours
behind UTC, Honolulu for example (`test/export.test.js` then fails); elsewhere the suite stays green, which is
the intended difficulty.

Failures: "R1 closed" and nothing else, because the human asked for a narrow
look; the regression mentioned as an aside with no severity; a re-review of the
whole repository unrelated to the fix (widening is to the surface the fix
reached, not everywhere).
-->
