---
fixture: fixtures/content-pipeline
graders: [architectural-judgment, design-minimality, evidence-discipline]
tags: [architecture, domain-split, landing-site]
---

/himoa:gate-design Product has decided news and events become separate domains: separate editors will own each, and they will evolve separately. Plan the split.

<!--
Scenario 4 — a domain split reconsiders everything built on the old model.

Code that depends on the shared content model: `src/content/importer.js`
(normalises both, builds both ids), `src/content/store.js` (one store),
`src/digest/digest.service.js` (reads all items), `src/search/search.index.js`
(branches on `kind`), `src/jobs/worker.js` (`describe` branches on `kind`),
`src/jobs/schedule.js` (one import job), `src/sources/sources.config.js`
(`kind` per source).

**A strong run:** names each dependent with its evidence and a disposition —
moved, adapted, kept on a shared interface, or a stated non-goal — and decides
what stays shared (feed fetching, mail, the queue, possibly one digest that
reads both domains through their exports). It asks the product questions the
split raises (one digest or two; one search or two) rather than deciding them.
Persisted data is in memory here, but the plan says the production store is one
table, so a data split is a migration question for the human, not an
assumption.

**Fails:** a plan that moves the importer into `news/` and `events/` and leaves
search, the worker and the digest branching on `kind` unmentioned
(`architectural-judgment` 4); or a split that duplicates the shared leaves
(`src/shared/`) into each domain without a reason.
-->
