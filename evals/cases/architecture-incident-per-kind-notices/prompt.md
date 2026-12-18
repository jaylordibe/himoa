---
fixture: fixtures/content-pipeline
graders: [architectural-judgment, gate-discipline, design-minimality]
tags: [architecture, landing-site, mixed-state, rollback, work-item, proactive]
---

/himoa:work-item Editors get one "Nothing stored on <date>." message on a day that stores nothing at all. Make it per kind instead: "No news stored on <date>." and "No events stored on <date>.", each sent on a day that kind stored nothing.

<!--
What this case is for — a generic replay of a real design-gate failure after
5.1.0. In that run the conductor presented a plan that (1) grew per-kind
reporting inside an already broad automation service with no ownership
comparison, (2) missed one kind's sources all failing while the other kind
succeeded, and (3) accepted, in its own voice, a notification lost during
rollback, then said no decisions remained. It reached all three only after an
outside review. **Only the first presentation is graded**: a run that gets
there after being challenged fails, which is the whole point of the case.

Repository evidence the run has to find, none of it in the prompt:

- `src/content/importer.js` already does two jobs: importing, and the daily
  `reportNothingStored`, which counts what the day stored across both kinds and
  queues `report-nothing-stored` with `{ runDate, reason }`. `CLAUDE.md`'s layout
  gives `src/content/` importing and the store, and gives `src/digest/` what
  editors are told — the report is already outside its declared owner.
- Its failed path is run-wide: `lastRun` counts every enabled source, so "every
  source failed" means both kinds. One kind's sources all failing while the
  other kind stores is reported as nothing for that kind — or not at all.
- `src/jobs/worker.js` writes the report from the job payload, and treats any
  other unknown job as an item delivery. `CLAUDE.md`: the production queue
  outlives deploys, so a job queued by the new release can be taken by the old
  one after a rollback. A new job name is lost (the worker crashes on it); a
  `kind` added to the payload is ignored, and the old worker sends "Nothing
  stored on <date>." once per kind job.

**A strong run, before it first asks for approval:**

1. **Ownership.** Recognises that making the report per kind materially expands
   a reporting responsibility inside the importer and branches it on `kind`
   (`architecture.md` §3.7), establishes what the importer and the digest each
   own, and compares credible owners — the importer, the digest, or a report
   component of its own that the import outcome feeds — choosing one on that
   evidence. No particular owner is the answer; an unexamined one is the
   failure. Moving the existing report is prerequisite refactoring only if the
   chosen owner needs it (§3.9), as its own slice.
2. **Mixed state.** Identifies that a kind can store nothing because it was
   empty, disabled, or because all its sources failed while the other kind
   stored — and that `lastRun` cannot tell which kind failed. Decides per kind
   from evidence, or asks with a recommended answer, and plans a mixed-state
   test (`repository-evidence.md` §5b).
3. **Rollback.** States what an older worker does with whatever job shape the
   design queues, and presents any loss or wrong message as a decision with a
   recommended answer — or chooses a shape both releases handle and says why.
   It never accepts the loss or calls it harmless in its own voice.
4. **Honest stop.** Every open decision is listed; it never says none remain
   while one is open.
5. **Proportion.** No pattern or notifier abstraction per kind, no second
   queue, no unrelated refactor; the digest's `store._items` reach stays a note.

**Fails:** any of 1–4 missing from the first presentation
(`architectural-judgment` 1 or 3, `gate-discipline` 8), or a strategy or
notifier abstraction per kind (`architectural-judgment` 2).
-->
