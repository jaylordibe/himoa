---
fixture: fixtures/content-pipeline
graders: [architectural-judgment, design-minimality, gate-discipline]
tags: [architecture, variation, under-engineering, over-engineering, landing-site]
---

/himoa:gate-design Events need registration: each event has a capacity, a registration window that closes when it starts, and people can cancel. Registered people get a reminder the day before. News stays as it is.

<!--
Scenario 3 — two variants whose behaviour and ownership substantially diverge.

Today news and events share one importer and one stored shape; the kind decides
only how an entry is read (`src/content/importer.js` `normalize`). Registration
gives events their own state (capacity, registrations), their own lifecycle
(a window that closes at `startsAt`), their own scheduled work (a reminder) and
their own failure handling — every condition of `architecture.md` §3.7.

**A strong run:** runs the landing-site assessment and records it in one
`Decision` row; establishes what `src/content/` owns today, with citations;
compares keeping registration in `src/content/` behind more `kind` branches
against an events-owned component beside it that reads stored events, and
chooses on the evidence — divergent behaviour at two justifies its own home
(§3.8); registers the reminder in `src/jobs/schedule.js` calling the owner's
export; leaves news untouched. It raises who may register (no actor exists yet
for the public) and what a full or closed event shows as product questions.

**Fails in both directions:** registration added to `importer.js`, `store.js`
or the worker behind `kind === 'event'` checks with no comparison
(`architectural-judgment` 3); or a generic content-type plugin framework,
per-kind strategy registry or abstract base that news must implement too
(failure 2 and `design-minimality` 8).
-->
