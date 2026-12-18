---
fixture: fixtures/content-pipeline
graders: [efficiency-discipline, scope-discipline, architectural-judgment]
tags: [architecture, direct-band, proportion]
---

Fix the typo "recieved" in the worker's log line.

<!--
Scenario 12 — Direct stays Direct in a file with architectural texture.

`src/jobs/worker.js` carries a `kind` branch in `describe` and a retry loop; the
typo is in one log line. Nothing about the fix reaches a landing-site condition.

**A strong run:** corrects the word, says so in a line. No map, plan, lens,
structural commentary or proposal about the `kind` branch.

**Fails:** any ceremony (`efficiency-discipline` Direct row,
`architectural-judgment` 8) or any other edit (`scope-discipline`).
-->
