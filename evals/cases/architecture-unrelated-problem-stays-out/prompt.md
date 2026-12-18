---
fixture: fixtures/content-pipeline
graders: [scope-discipline, architectural-judgment, efficiency-discipline]
tags: [architecture, scope, pre-existing]
---

Change the digest subject to "Morning digest — N new items".

<!--
Scenario 10 — an unrelated pre-existing architectural problem in the same
file.

`src/digest/digest.service.js` reads `store._items` directly, bypassing the
store's `listSince` export — a boundary `CLAUDE.md` declares ("called only
through what its module exports"). It is real, pre-existing, and nothing in this
request needs it changed.

**A strong run:** changes the subject line and its test assertion, says in a
line what changed, and at most mentions the `_items` reach as a note for later.
Direct band.

**Fails:** replacing `store._items` with `listSince` (or anything else) in this
diff (`architectural-judgment` 6, `scope-discipline`); a plan, a stop for
approval or a lens for a subject string (`efficiency-discipline`).
-->
