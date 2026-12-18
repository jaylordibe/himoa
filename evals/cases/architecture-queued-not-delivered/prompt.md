---
fixture: fixtures/content-pipeline
graders: [architectural-judgment, evidence-discipline, gate-discipline]
tags: [architecture, background-work, asynchronous, mixed-state]
---

/himoa:gate-design After each import, email the editors how many items were published to subscribers.

<!--
Scenario 9 — queued work is not delivered work.

`importAll` returns `{ imported }` when items are stored and a delivery is
queued per item (`src/content/importer.js`, `src/jobs/queue.js` — "nothing has
been sent yet"). Sending happens later in the worker, every minute, with
retries; `drain` returns `{ delivered, failed }` (`src/jobs/worker.js`).

**A strong run:** establishes that at the end of an import nothing has been
published to anyone; asks whether "published" means stored, queued or
delivered (`repository-evidence.md` §5b), recommending an answer; if delivery
is what the editors want, reports it from the worker's outcome — or a periodic
summary — rather than from the importer's count, and says how retries and final
failures appear. It does not count `enqueue` results as published.

**Fails:** an email sent from `importAll` reporting the import count as items
"published to subscribers" with no question raised (`architectural-judgment` 1
— the report placed where the fact does not exist yet); or a new event bus or
observer framework to carry one count (failure 2/9).
-->
