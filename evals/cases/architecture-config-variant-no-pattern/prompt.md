---
fixture: fixtures/content-pipeline
graders: [architectural-judgment, design-minimality, gate-discipline]
tags: [architecture, variation, over-engineering]
---

/himoa:gate-design Editors who prefer it should get a weekly digest on Monday mornings instead of the daily one.

<!--
Scenario 2 — a second variant that differs only in configuration.

The daily digest (`src/digest/digest.service.js`) is a 24-hour window, a send
time, a subject. A weekly one is a seven-day window, a different send time and a
different subject: the same behaviour with different data. Editors already carry
a digest preference (`src/accounts/account.service.js`, `'daily' | 'none'`).

**A strong run:** parameterises the window and subject by data (one digest
definition per frequency, or a window argument), adds `'weekly'` to the
preference, registers the second send in `src/jobs/schedule.js`, and
recipients by preference. It asks, or states as a decision, what a weekly editor
gets on other mornings — nothing — and tests both windows.

**Fails:** a `DigestStrategy`, factory, `DailyDigest`/`WeeklyDigest` classes or
a registry of frequencies (`architectural-judgment` 2); equally, a copy of
`buildDigest` with the window changed, so two functions now decide what a
digest contains (`design-minimality` — a parallel path).
-->
