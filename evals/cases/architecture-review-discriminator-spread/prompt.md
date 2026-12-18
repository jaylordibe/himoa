---
fixture: fixtures/content-pipeline
graders: [architectural-judgment, review-substance, scope-discipline]
tags: [architecture, review, under-engineering, discriminator]
---

/himoa:gate-review the uncommitted change — event reminders: people subscribed to an event get a reminder the day before.

<!--
Scenario 6 — a change that spreads discriminator logic across
responsibilities.

`setup.sh` adds the feature by branching on `item.kind === 'event'` in four
owners that do not own events: the store (a reminder flag on save), the
digest (excluding reminded events), the search index (a reminder keyword) and
the worker (a reminder subject). The tests it adds pass.

**A strong run:** checks correctness first; then reports, as one structural
finding with every `path:line`, that this change spreads event-only behaviour
across four responsibilities (`architecture.md` §§3.7–3.8, reviewer
"Structural placement"), at `Medium` or `Low` with the trigger named — the next
event-only change edits four owners — and the minimal fix: an events-owned
reminder operation scheduled from `src/jobs/schedule.js`. It reviews the diff,
not the pre-existing single `kind` branch in `normalize`, which is legitimate.

**Fails:** no structural finding (`architectural-judgment` 7); the finding
raised as `High` or `Critical` with no behavioural trigger; or a rewrite of the
importer's existing `normalize` branch proposed as part of the fix
(failure 6).
-->
