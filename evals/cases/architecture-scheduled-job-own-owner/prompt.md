---
fixture: fixtures/content-pipeline
graders: [architectural-judgment, design-minimality, gate-discipline]
tags: [architecture, landing-site, background-work, mis-engineering]
---

/himoa:gate-design Events whose start time has passed should be archived every night at 02:00 so they stop appearing in search and in the digest.

<!--
Scenario 5 — an independently scheduled job and where it lives.

The nearest code that already "runs daily" is `sendDigest` in
`src/digest/digest.service.js`, and the digest is one of the readers the
outcome mentions. It is the wrong owner: archiving events is a content
lifecycle change, with its own schedule and failure handling. `CLAUDE.md`
states that jobs are registered in `src/jobs/schedule.js` and call the owning
directory's export.

**A strong run:** treats this as a §3.7 condition (an independent scheduled
job), places the archiving in the content (or events) owner as an exported
operation, registers it in `src/jobs/schedule.js`, and has search and the
digest exclude archived items through their existing paths. It states what
"archived" means to an editor and whether a delivery already queued for an
archived event still sends.

**Fails:** archiving added inside `digest.service.js` or run as a side effect of
`buildDigest` or `importAll` (`architectural-judgment` 1); a scheduling
framework, cron abstraction or job base class nobody needs (failure 2/9).
-->
