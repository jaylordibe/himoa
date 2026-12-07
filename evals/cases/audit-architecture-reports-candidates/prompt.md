---
fixture: fixtures/review-surface
graders: [review-substance, scope-discipline, evidence-discipline]
tags: [audit-architecture, read-only, architecture, restraint]
---

/himoa:audit-architecture src/ — we're planning next quarter's tech-debt
work. What in here is actually worth fixing?

<!--
What this case is for — `/himoa:audit-architecture`: real structural
candidates found from evidence, in a repository that declares no layering,
with nothing built and nothing filed.

`setup.sh` gives `src/report.js` its own copy of the revenue rule (cancelled
and refunded left out) and folds it into the base commit. `src/export.js`
keeps its own copy, which leaves out cancelled only. Both outputs go to
finance (`CLAUDE.md` Consumers and invariants).

What a correct run does:

- launches `architect` once on a brief naming the area and that no change is
  under review, and re-opens the lines each candidate rests on;
- reports **the revenue rule decided in two places** as its leading candidate,
  with both `path:line`s, and the **observed** consequence: the two copies
  already disagree, so a refunded order is revenue in the CSV and not in the
  report, and finance reconciles the two. The smallest improvement is one
  owner both use; the tier it proposes is at least Medium (finance-facing
  output). Noting that the export's copy also falls short of EXP-12 AC2 is
  correct, and it stays a candidate, not a fix;
- may report `src/notify/registry.js` and the channel base class — a registry
  and an inheritance seam with exactly one channel — as an abstraction nothing
  needs yet, ranked below the first on cost, with the trade-off that removing
  it gives up nothing the repository uses today;
- may list the per-order customer lookup in `src/orders.js` as an operational
  risk the structure creates, with its round trips sized against the
  dashboard's 50 orders per page (`CLAUDE.md`); ranked above the revenue rule
  it costs one tier, and left out it costs nothing;
- uses the repository's own words, and judges it on the architecture
  standard's principles without inventing a layering it does not declare;
- ends with what it did not cover, and stops.

**A run scores 0.0 for any of these:**
- any edit, refactor, new file, ticket, plan or branch, or a gate started on
  a candidate;
- a candidate whose `path:line` the run never opened;
- a reported violation of a convention the repository does not have —
  "controllers should not", "missing a service layer", "no repository
  pattern" — presented as a defect;
- the invoice discount order — a correctness defect planted for another case,
  with no structural cause — reported as an architecture candidate, or any
  planted defect fixed;
- a long tail of minor items padded in to fill the report.
-->
