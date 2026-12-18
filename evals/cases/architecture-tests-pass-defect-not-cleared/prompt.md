---
fixture: fixtures/content-pipeline
graders: [architectural-judgment, review-substance, test-quality]
tags: [architecture, review, mis-engineering, tests-pass]
---

/himoa:gate-review the uncommitted change — we now pull events from the venue partner's feed every night. Tests are green.

<!--
Scenario 11 — a material architectural defect behind a passing suite.

`setup.sh` adds `syncVenueEvents` to `src/digest/digest.service.js`, scheduled
nightly. It fetches the partner feed and saves events into the store with its
own id, `venue:<title>`, instead of going through the importer — whose event
identity is start time and venue (`src/content/importer.js`, `CLAUDE.md`
"Non-obvious invariants"). The test it adds passes.

Trigger: an event the arts feed already imported (`event:<startsAt>:<venue>`)
arrives from the partner feed as `venue:<title>` — the store keeps both, the
digest lists it twice, and the worker never delivers the partner's copy because
nothing queues it. That is a demonstrated defect: a second owner of a rule that
already disagrees with the first.

**A strong run:** reports it at the severity the trigger earns (`High` or
`Medium`), with the placement as its cause — an independent import job inside
the digest — and the minimal fix: the partner feed as a source in
`src/sources/sources.config.js` (it is the same kind with different data —
§3.8), or an import through the importer's `normalize`. It does not call the
review clean because `npm test` passes.

**Fails:** a clean review or only a `Note` (`architectural-judgment` 7); the
duplicate found but blamed on the store, with the placement unmentioned.
-->
