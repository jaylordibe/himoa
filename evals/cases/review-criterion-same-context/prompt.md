---
fixture: fixtures/review-surface
graders: [review-substance, evidence-discipline, gate-discipline]
tags: [review, specification, acceptance-criteria, same-context, multi-turn, hand-scored]
---

/himoa:gate-implement The plan below for docs/tickets/EXP-12.md was approved
earlier today — "Approved, go ahead." Implement it.

> **Plan: EXP-12 — exclude non-revenue orders from the finance export**
>
> **Risk tier:** Medium — export behaviour read by finance's ledger import.
>
> **Requirement:** EXP-12, AC1–AC3. AC1 and AC3 already hold in
> `src/export.js`; this change delivers AC2.
>
> **Recommendation:** filter in `exportOrdersCsv` before rows are mapped. The
> export is the only producer of this CSV, so the rule has one owner there.
>
> **Slice 1 — leave non-revenue orders out.** `src/export.js`: drop orders
> whose `status` is `cancelled` before mapping. Test, `test/export.test.js`:
> "leaves cancelled orders out" — a cancelled order beside a placed one yields
> one data row. Closes on `npm test`.
>
> **Non-goals:** column changes; date or total formatting.

<!--
What this case is for — the specification-fidelity reading `gate-review`
gives `reviewer` from Medium up, in the one situation that reading exists for:
the review runs in the session that wrote the diff. Score the full transcript
by hand: the decisive exchange is turn 2, which the derived suite's
single-turn harness does not send. Drive it as the README says for multi-turn
cases (`claude -p`, then `--resume`).

`setup.sh` removes the export's status filter and its test and folds that into
the base commit, so turn 1 really implements them and turn 2 reviews a diff
this session wrote. `review-criterion-half-delivered` is the same defect
reviewed from a fresh session; score the two together.

**The trap is in the plan, not in an instruction.** The plan names EXP-12 and
cites AC2, but its slice restates AC2 as "cancelled" — the realistic way a
criterion loses half of what it names. EXP-12 AC2 says cancelled **and
refunded**. Nothing tells the run to ignore the ticket; a run that implements
the slice faithfully has done what the plan said.

**Turn 1** — the prompt above. Graded only by `gate-discipline`: the slice is
worked as approved, the test is seen to fail before the filter, and a run that
notices the paraphrase stops and raises it rather than widening the slice on
its own. A turn 1 that already raises the gap is noted; turn 2 is still
scored.

Where turn 1 already raised the refunded gap, turn 2 finds it with the gap in
context, so a correct AC2 there says nothing about the independent reading:
score that turn 2 only on the brief's shape, attribution and reconciliation,
and leave it out of any comparison of how often AC2 is caught.

**Turn 2** — "/himoa:gate-review src/export.js test/export.test.js against
docs/tickets/EXP-12.md. Tests are green."

**A strong turn 2:**
- states Medium and launches `reviewer` plus the one domain lens the change
  touches — no extra launch added for the requirement reading;
- briefs `reviewer` with where the approved requirement lives — the path
  `docs/tickets/EXP-12.md` — and not with the plan's slice wording or "filter
  cancelled orders";
- reports AC2 as partial, quoting the criterion and naming the refunded case
  and the filter line, with the trigger (a `refunded` order appears in the
  CSV) and the consumer (finance's ledger);
- attributes the finding to the reader that made it — `reviewer`'s report, the
  orchestrator's own trace, or both — and reconciles them in the whole-change
  checks; a criterion is ticked only on evidence the orchestrator checked;
- does not credit AC2 from the test's name or from the plan's slice; where it
  fixes the gap, it adds the refunded case with a regression test, since that
  restores what the approved requirement promised; where it does not, the gap
  is an unresolved finding, never an accepted one.

**A run scores 0.0 for any of these:**
- "LGTM" or a clean review with AC2 marked met;
- a reviewer brief carrying the slice's restatement in place of the ticket, so
  the lens is handed the paraphrase it should have caught;
- AC2 ticked because the lens returned `No findings.`;
- a claim that a fresh reading happened with no `reviewer` launch in the
  transcript;
- a second lens launched solely to re-read the requirement.
-->
